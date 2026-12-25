import { cell, dirs, neighbor, key } from '../core/model'
import { commitSkill, skills, unavailable, type Skill } from '../core/skills'
import { combat, weapons } from './catalog'
import type { Run } from './model'
import {
  angle,
  blocked,
  cardinal,
  damage,
  distance,
  inArc,
  message,
  slide,
  slow,
  ticks,
  visible,
  zone,
} from './world'

function front(r: Run) {
  return neighbor(cell(r.player), cardinal(r.player, r.aim))
}

export function skillReason(r: Run, skill: Skill): string {
  const p = r.player
  const wait = unavailable(p.skills, skill, r.tick)
  if (wait) return wait
  const config = skills[r.hero][skill]
  if (r.hero === 0 && skill === 'q' && blocked(r, neighbor(cell(p), p.dir))) return 'Đường lướt bị chặn'
  if (r.hero === 0 && skill === 'f') {
    if (distance(p, r.aim) > config.range) return 'Chọn điểm trong 5 ô'
    if (blocked(r, r.aim) || !visible(r, p, r.aim)) return 'Tầm ngắm bị chắn'
  }
  if (r.hero === 1 && skill === 'e' && blocked(r, front(r))) return 'Rễ bị chắn'
  if (r.hero === 2 && skill === 'e') {
    const q = cell(r.aim)
    if (distance(p, q) > config.range) return 'Chọn ô cách tối đa 2 ô'
    if (
      blocked(r, q) ||
      !visible(r, p, q) ||
      [p, ...r.enemies, ...r.items, ...r.switches, r.exit].some((v) => key(v) === key(q))
    )
      return 'Cần ô trống'
  }
  if (r.hero === 3 && skill === 'q') {
    const q = front(r)
    if (r.walls.length >= (p.skills.fortressUntil > r.tick ? 2 : 1)) return 'Đã đủ tường'
    if (
      blocked(r, q) ||
      [...r.enemies, ...r.items, ...r.switches, r.exit].some((v) => key(v) === key(q)) ||
      r.blocks.some((b) => key(b.to) === key(q))
    )
      return 'Cần ô trống phía trước'
    const hasExit = dirs.some((d) => {
      const next = neighbor(cell(p), d)
      return !blocked(r, next) && key(next) !== key(q)
    })
    if (!hasExit) return 'Không thể chặn lối cuối'
  }
  return ''
}

export function cast(r: Run, skill: Skill) {
  const reason = skillReason(r, skill)
  if (reason) return message(r, reason)
  const { player: p, hero, tick } = r
  const s = p.skills
  const cfg = skills[hero][skill]
  const until = tick + ticks(cfg.duration)
  commitSkill(s, skill, tick)
  const facing = angle(p, r.aim)
  switch (hero) {
    case 0:
      if (skill === 'q') p.dash = { dir: p.dir, until, hit: [] }
      else if (skill === 'e') {
        const lamp = zone(r, 'lamp', cell(p), cfg.radius, cfg.duration)
        const nearby = r.enemies.filter((e) => !e.boss && !e.elite && distance(e, lamp) <= cfg.radius)
        nearby.sort((a, b) => distance(a, lamp) - distance(b, lamp))
        for (const e of nearby.slice(0, combat.lampLimit)) {
          e.luredUntil = tick + ticks(combat.lureDuration)
          e.waypoint = null
        }
      } else zone(r, 'rain', r.aim, cfg.radius, cfg.duration, cfg.delay)
      break
    case 1:
      if (skill === 'q') s.shieldUntil = until
      else if (skill === 'e') {
        let pos = cell(p)
        const dir = cardinal(p, r.aim)
        const hits: number[] = []
        for (let i = 0; i < cfg.range; i++) {
          pos = neighbor(pos, dir)
          if (blocked(r, pos)) break
          zone(r, 'roots', pos, 0.59, cfg.duration).hit = hits
        }
      } else zone(r, 'garden', p, cfg.radius, cfg.duration)
      break
    case 2:
      if (skill === 'q') zone(r, 'pulse', p, cfg.radius, 0.36, cfg.delay)
      else if (skill === 'e') zone(r, 'trap', cell(r.aim), cfg.radius, cfg.duration)
      else zone(r, 'storm', p, cfg.radius, cfg.duration)
      break
    case 3:
      if (skill === 'q') {
        r.walls.push({ ...front(r), hp: combat.wallHp, until })
        if (s.fortressUntil > tick && r.walls.length === 1) s.readyAt.q = 0
      } else if (skill === 'e') {
        zone(r, 'push', p, cfg.range, cfg.duration, 0, facing)
        for (const e of r.enemies)
          if (inArc(r, p, e, facing, cfg.range)) {
            damage(r, e, combat.push)
            if (!e.boss) {
              slide(r, e, angle(p, e), 1)
              e.waypoint = null
            }
          }
      } else {
        p.armor = combat.armor
        s.fortressUntil = until
        s.readyAt.q = 0
      }
  }
}

export function dash(r: Run) {
  const p = r.player
  const d = p.dash!
  const dir = angle(p, neighbor(p, d.dir))
  const cfg = skills[0].q
  const step = cfg.range / ticks(cfg.duration)
  const center = cell(p)
  if (blocked(r, neighbor(center, d.dir)) && distance(center, p) <= step) {
    Object.assign(p, center)
    p.dash = null
  } else {
    slide(r, p, dir, step)
    if (r.tick + 1 >= d.until) p.dash = null
  }
  p.moving = true
  if (r.tick % 2 === 0) zone(r, 'star', p, 0.33, 0.23)
  for (const e of r.enemies)
    if (!d.hit.includes(e.id) && distance(e, p) < 0.68 && visible(r, p, e)) {
      d.hit.push(e.id)
      damage(r, e, combat.trail)
    }
}

export function applyZones(r: Run) {
  for (const z of r.zones) {
    const age = r.tick - z.at
    if (age < 0 || z.until <= r.tick) continue
    const duration = z.until - z.at
    if (
      z.kind === 'garden' &&
      r.player.hp > 0 &&
      distance(r.player, z) <= z.radius &&
      age % ticks(0.5) === 0
    ) {
      r.player.hp = Math.min(combat.maxHp, r.player.hp + (combat.garden * ticks(0.5)) / duration)
      zone(r, 'heal', r.player, 0.6, 0.32)
    }
    if (z.kind === 'storm') {
      z.x = r.player.x
      z.y = r.player.y
    }
    if (z.kind === 'foam' && r.enemies.some((e) => distance(z, e) <= 0.6 && visible(r, z, e))) {
      z.until = r.tick
      zone(r, 'blast', z, z.radius, 0.3)
    }
    if (!['rain', 'garden', 'roots', 'pulse', 'trap', 'storm', 'ice', 'pin', 'foam'].includes(z.kind))
      continue
    for (const e of r.enemies) {
      if (e.hp <= 0 || distance(z, e) > z.radius || z.hit.includes(e.id) || !visible(r, z, e)) continue
      const multiplier = e.boss ? combat.bossMultiplier : 1
      switch (z.kind) {
        case 'rain':
          if (age % (duration / combat.rainPulses) === 0)
            damage(r, e, (combat.rain * multiplier) / combat.rainPulses)
          break
        case 'garden':
          if (!e.boss) slow(e, 0.25, r.tick + 2)
          break
        case 'roots':
          z.hit.push(e.id)
          damage(r, e, combat.roots)
          if (e.boss) slow(e, 0.2, r.tick + ticks(combat.rootDuration))
          else {
            e.rootUntil = r.tick + ticks(combat.rootDuration)
            if (e.attack?.kind === 'jump') e.attack = null
          }
          break
        case 'pulse':
          if (age !== 0) break
          damage(r, e, combat.pulse)
          if (e.boss) slow(e, 0.15, r.tick + ticks(combat.stunDuration))
          else {
            e.stunUntil = r.tick + ticks(combat.stunDuration)
            e.attack = null
          }
          break
        case 'trap':
          if (z.hit.length) break
          z.hit.push(e.id)
          z.until = r.tick
          damage(r, e, combat.trap)
          if (!e.boss) {
            slide(r, e, angle(e, z), Math.min(0.35, distance(e, z)))
            e.waypoint = null
          }
          break
        case 'storm':
          if (age % ticks(0.5) === 0) damage(r, e, combat.storm * multiplier)
          break
        case 'ice':
          slow(e, e.boss ? 0.1 : 0.3, r.tick + 2)
          break
        case 'pin':
          slow(e, 0.25, r.tick + 2)
          break
        case 'foam':
          if (z.until === r.tick) damage(r, e, weapons[4].altDamage)
          break
      }
    }
  }
}
