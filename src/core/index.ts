import { botInput, botSkill } from './bots'
import { HZ, ROUND_TICKS, type Input, type Match } from './model'
import { contact, detonate, move, place } from './rules'
import { affectZones, cast, dash, expireZones } from './abilities'
import { energyConfig, gainEnergy, strideBoost } from './skills'

export * from './model'
export * from './skills'
export { maps } from './maps'
export { skillReason, warningTicks } from './abilities'
export { blast, forecast } from './rules'

/** Advance exactly 1/60 s. Input.bomb is a single press, not a held key. */
export function step(m: Match, input: Input = {}) {
  if (m.result) return
  m.tick++
  m.events = []
  m.flames = m.flames.filter((f) => f.until > m.tick)
  expireZones(m)
  for (const actor of m.actors) {
    if (!actor.alive) continue
    const action = actor.id === 0 ? input : botInput(m, actor)
    if (actor.id !== 0) botSkill(m, actor, action)
    if (action.skill && !actor.dash) {
      if (action.dir) actor.dir = action.dir
      cast(m, actor, action.skill, action.aim)
    }
    if (action.bomb) place(m, actor)
    if (actor.dash) dash(m, actor)
    else move(m, actor, action.dir)
    strideBoost(actor.skills, actor.moving && !!action.dir, !!action.dir && !actor.moving)
  }
  affectZones(m)
  detonate(m)
  for (const a of m.actors) {
    if (!a.alive) continue
    contact(m, a)
    if (a.alive && m.tick % (energyConfig.period * HZ) === 0) gainEnergy(a.skills, energyConfig.survival)
  }

  const survivors = m.actors.filter((a) => a.alive)
  if (survivors.length === 1) m.result = { winner: survivors[0].id, reason: 'last' }
  else if (!survivors.length) m.result = { winner: null, reason: 'draw' }
  else if (m.tick >= ROUND_TICKS) m.result = { winner: null, reason: 'timeout' }
}
