import { key, neighbor, dirs, type Point } from '../src/core/model'
import { weapons, skillReason, type Run, type RunInput } from '../src/adventure'
import { blocked, cardinal, distance, nextCell, visible } from '../src/adventure/world'

// Only keyboard and pointer actions, no state changes. Can be imported by a dev
// browser harness to drive the identical test run through the public controls.
export function drive(r: Run): RunInput {
  const p = r.player
  if (!r.weapons[1]) return { interact: true }
  const byDistance = (a: Point, b: Point) => distance(p, a) - distance(p, b)
  const targets = [...r.enemies].filter((e) => nextCell(r, p, e)).sort(byDistance)
  const sight = targets.find((e) => visible(r, p, e))
  const target = sight ?? targets[0]
  const input: RunInput = {}
  const pickup = r.items.find((i) => i.kind === 'health' && p.hp < 55 && distance(p, i) <= 1.05)
  const pad = r.switches.find((s) => distance(p, s) <= 1.05)
  if (pickup || pad || (r.open && distance(p, r.exit) <= 1.05)) input.interact = true
  let destination: Point | undefined
  if (target) {
    input.aim = { x: target.x, y: target.y }
    const dist = distance(p, target)
    const g = r.weapons[1]!
    const spec = weapons[g.id]
    const use = (g.ammo === -1 || g.ammo >= spec.cost || g.reserve > 0) && dist <= spec.range
    input.slot = use ? 2 : 1
    input.primary = !!sight
    if (!sight || dist > 6) destination = target
    if (!skillReason(r, 'f') && dist < 2.5) input.skill = 'f'
    else if (!skillReason(r, 'q') && (r.hero === 1 || (r.hero === 2 && dist <= 1.5))) input.skill = 'q'
    else if (!skillReason(r, 'e') && dist < 1.5 && r.hero !== 0) input.skill = 'e'
    if (target.attack && target.attack.at - r.tick < 60) {
      const a = target.attack
      const choices = dirs
        .map((d) => neighbor({ x: Math.round(p.x), y: Math.round(p.y) }, d))
        .filter((q) => !blocked(r, q))
      const risk = (q: Point) =>
        a.kind === 'line'
          ? Math.abs(
              (q.x - target.x) * Math.sin(target.angle) - (q.y - target.y) * Math.cos(target.angle),
            )
          : distance(a.target, q)
      if (risk(p) < Math.max(0.85, a.radius + 0.25))
        destination = choices.sort((a, b) => risk(b) - risk(a))[0]
    }
  } else destination = [...r.switches].sort(byDistance)[0] ?? r.exit
  if (destination) {
    const q = nextCell(r, p, destination)
    if (q && key(q) !== key(p)) input.dir = cardinal(p, q)
  }
  return input
}
