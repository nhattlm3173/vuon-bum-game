import { HZ, cell, key, type Point } from '../core/model'
import { monsters } from './catalog'
import type { Enemy, Run } from './model'
import { launch } from './weapons'
import {
  angle,
  blocked,
  damage,
  distance,
  endpoint,
  hurt,
  message,
  nextCell,
  slide,
  ticks,
  visible,
  zone,
} from './world'

type Attack = NonNullable<Enemy['attack']>['kind']

function walkTo(r: Run, e: Enemy, target: Point) {
  if (e.rootUntil > r.tick || !monsters[e.kind].speed) return
  if (e.recovering && distance(e, cell(e)) <= 0.02) e.recovering = false
  if (e.recovering) {
    e.waypoint = cell(e)
  } else if (distance(endpoint(r, e, angle(e, target), distance(e, target)), target) < 0.001) {
    e.waypoint = { x: target.x, y: target.y }
  } else if (
    !e.waypoint ||
    distance(e, e.waypoint) < 0.02 ||
    blocked(r, e.waypoint) ||
    !visible(r, e, e.waypoint)
  ) {
    e.waypoint = nextCell(r, e, target)
  }
  const dest = e.waypoint
  if (!dest) return
  const speed = monsters[e.kind].speed * (1 - Math.max(0, ...e.slows.map((s) => s.power)))
  e.angle = angle(e, dest)
  const before = distance(e, dest)
  slide(r, e, e.angle, Math.min(before, speed / HZ))
  // When a diagonal clips a corner, rejoin the lane center before retrying.
  if (before <= distance(e, dest)) {
    e.recovering = true
    e.waypoint = cell(e)
  } else if (distance(e, dest) < 0.01) e.waypoint = null
}

function warn(r: Run, e: Enemy, kind: Attack, target: Point) {
  const dir = angle(e, target)
  const q =
    kind === 'line'
      ? endpoint(r, e, dir, 12, true)
      : kind === 'jump'
        ? endpoint(r, e, dir, Math.min(4, distance(e, target)))
        : kind === 'melee'
          ? target
          : e
  const radius = { melee: 0.86, jump: e.boss ? 1.6 : 1.18, burst: 2.4, blast: 1.65, line: 0.2 }[kind]
  const delay = { melee: 0.48, jump: 1.12, burst: 0.9, blast: 1.2, line: 0.82 }[kind]
  e.angle = dir
  e.attack = { kind, target: { x: q.x, y: q.y }, radius, at: r.tick + ticks(delay) }
  e.waypoint = null
}

function attack(r: Run, e: Enemy) {
  const a = e.attack!
  if (a.kind === 'jump' && a.at - r.tick <= 24) {
    if (a.at - r.tick === 24) e.jumpAt = r.tick
    const dir = angle(e, a.target)
    slide(r, e, dir, distance(e, a.target) / (a.at - r.tick + 1))
  }
  if (a.at > r.tick) return
  const cfg = monsters[e.kind]
  const amount = cfg.damage + (e.phase - 1) * 2
  if (a.kind === 'line') {
    launch(r, e, e.angle, -1, false, amount, 5 + e.phase, 12)
  } else {
    const center = a.kind === 'melee' ? a.target : e
    if (distance(center, r.player) <= a.radius && visible(r, e, r.player)) {
      hurt(r, amount, e, e.kind === 2 || e.boss ? 0.8 : 0.25)
    }
    if (a.kind === 'blast') {
      for (const other of r.enemies)
        if (e !== other && distance(e, other) <= a.radius && visible(r, e, other)) {
          damage(r, other, 55)
        }
      damage(r, e, e.hp)
    }
    if (a.kind === 'burst') {
      const count = e.phase === 3 ? 12 : 8
      for (let i = 0; i < count; i++)
        launch(r, e, e.angle + (i * 2 * Math.PI) / count, -1, false, 6, 3.3, 7)
    }
    zone(r, a.kind === 'melee' ? 'slash' : 'blast', center, a.radius, 0.3, 0, e.angle)
  }
  e.attack = null
  e.nextAt = r.tick + ticks(cfg.cooldown - (e.phase - 1) * 0.12)
}

function bossMove(e: Enemy): Attack {
  if (e.kind === 5) return e.pattern % 2 ? 'line' : 'jump'
  if (e.kind === 6) return e.pattern % 2 ? 'burst' : 'line'
  if (e.phase === 1) return e.pattern % 2 ? 'jump' : 'line'
  const rotation: Attack[] =
    e.phase === 2 ? ['burst', 'jump', 'line'] : ['jump', 'burst', 'line', 'burst']
  return rotation[e.pattern % rotation.length]
}

export function updateEnemies(r: Run) {
  const lamp = r.zones.find((z) => z.kind === 'lamp')
  for (const e of r.enemies) {
    if (e.hp <= 0 || e.stunUntil > r.tick) continue
    e.slows = e.slows.filter((s) => s.until > r.tick)
    if (e.attack) {
      attack(r, e)
      continue
    }
    if (e.kind === 7 && e.phase < 3 && e.hp <= (e.maxHp * (3 - e.phase)) / 3) {
      e.phase++
      e.pattern = 0
      e.nextAt = r.tick + ticks(1.6)
      message(r, e.phase === 2 ? 'Giai đoạn 2 • Sóng tròn và nhảy' : 'Giai đoạn 3 • Bão 12 tia')
      zone(r, 'warn', e, 2.5, 1.6)
      continue
    }
    const target = lamp && e.luredUntil > r.tick ? lamp : r.player
    const d = distance(e, target)
    const reach = [0.82, 9, 0.98, 4, 1.18, 7, 8, 9][e.kind]
    if (r.tick >= e.nextAt && d <= reach && visible(r, e, target)) {
      const kind = e.boss ? bossMove(e) : (['melee', 'line', 'melee', 'jump', 'blast'] as const)[e.kind]
      if (kind !== 'jump' || e.rootUntil <= r.tick) {
        warn(r, e, kind, target)
        e.pattern++
      }
    } else if (d > (e.boss ? 2.2 : 0.6) || !visible(r, e, target)) {
      walkTo(r, e, target)
    }
  }
}

export function moveBlocks(r: Run) {
  for (const b of r.blocks) {
    if (r.tick < b.nextAt) continue
    if (!b.moving && [r.player, ...r.enemies, ...r.walls].some((p) => key(p) === key(b.to))) {
      b.nextAt = r.tick + 1
      continue
    }
    b.moving = true
    const t = Math.min(1, (r.tick - b.nextAt + 1) / 30)
    b.x = b.from.x + (b.to.x - b.from.x) * t
    b.y = b.from.y + (b.to.y - b.from.y) * t
    if (t === 1) {
      const from = b.from
      b.from = b.to
      b.to = from
      b.moving = false
      b.nextAt = r.tick + 90
    }
  }
}
