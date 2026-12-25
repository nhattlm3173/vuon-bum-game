import { cell, dirs, neighbor, key, HZ, type Point, type Dir } from '../core/model'
import { energyConfig, gainEnergy, strideBoost } from '../core/skills'
import { combat } from './catalog'
import type { Enemy, Run, Zone } from './model'

export const ticks = (s: number) => Math.round(HZ * s)
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
export const offset = (p: Point, a: number, d: number): Point => ({
  x: p.x + Math.cos(a) * d,
  y: p.y + Math.sin(a) * d,
})
export function cardinal(a: Point, b: Point): Dir {
  if (Math.abs(a.x - b.x) > Math.abs(a.y - b.y)) return b.x > a.x ? 'right' : 'left'
  return b.y > a.y ? 'down' : 'up'
}

export function message(r: Run, text: string) {
  r.message = text
  r.messageUntil = r.tick + ticks(1.6)
}

export function zone(
  r: Run,
  kind: Zone['kind'],
  p: Point,
  radius: number,
  duration: number,
  delay = 0,
  direction = 0,
): Zone {
  const at = r.tick + ticks(delay)
  const fx = {
    x: p.x,
    y: p.y,
    kind,
    radius,
    start: r.tick,
    at,
    until: at + ticks(duration),
    angle: direction,
    hit: [],
  }
  r.zones.push(fx)
  return fx
}

export function blocked(r: Run, p: Point, airborne = false) {
  const c = cell(p)
  const tile = r.tiles[c.y]?.[c.x]
  if (!tile || tile === 'wall' || (!airborne && tile === 'pit')) return true
  const k = key(c)
  return (
    r.doors.some((d) => key(d) === k) ||
    r.walls.some((w) => w.hp > 0 && key(w) === k) ||
    r.blocks.some((b) => key(b) === k || (b.moving && key(b.to) === k))
  )
}

// Sub-step rays and pushes so a shot or dash never skips a tile in a single tick.
export function endpoint(r: Run, from: Point, dir: number, range: number, airborne = false): Point {
  const steps = Math.ceil(range * 18)
  let result = { x: from.x, y: from.y }
  for (let i = 1; i <= steps; i++) {
    const next = offset(from, dir, (range * i) / steps)
    if (blocked(r, next, airborne)) break
    result = next
  }
  return result
}

export function visible(r: Run, from: Point, to: Point) {
  return distance(endpoint(r, from, angle(from, to), distance(from, to), true), to) < 0.001
}

export function inArc(r: Run, from: Point, to: Point, facing: number, range: number) {
  return (
    distance(from, to) <= range &&
    (distance(from, to) < 0.1 || Math.cos(angle(from, to) - facing) >= Math.SQRT1_2 - 1e-9) &&
    visible(r, from, to)
  )
}

// Breadth-first traversal returns the first cell of the shortest legal route.
export function nextCell(r: Run, from: Point, to: Point): Point | null {
  const start = cell(from)
  if (key(start) === key(to)) return { x: to.x, y: to.y }
  const queue: { p: Point; first?: Point }[] = [{ p: start }]
  const seen = new Set([key(start)])
  for (let i = 0; i < queue.length; i++) {
    const { p, first } = queue[i]
    for (const d of dirs) {
      const q = neighbor(p, d)
      if (seen.has(key(q)) || blocked(r, q)) continue
      if (key(q) === key(to)) return first ?? q
      seen.add(key(q))
      queue.push({ p: q, first: first ?? q })
    }
  }
  return null
}

export function slide(r: Run, p: Point, direction: number, amount: number) {
  Object.assign(p, endpoint(r, p, direction, amount))
}

// Keep the player centered when rounding a corner near a pillar.
export function walk(r: Run, d: Dir | null | undefined) {
  const p = r.player
  p.moving = false
  if (d) {
    p.dir = d
    const speed =
      combat.playerSpeed *
      (p.skills.boost ? 1.06 : 1) *
      (p.skills.fortressUntil > r.tick ? 1 - combat.armorPenalty : 1)
    const center = cell(p)
    const target = neighbor(center, d)
    const cross = d === 'up' || d === 'down' ? 'x' : 'y'
    const axis = cross === 'x' ? 'y' : 'x'
    let dest = target
    if (Math.abs(p[cross] - center[cross]) > 0.001) {
      dest = center
      if (blocked(r, target)) {
        const side = { ...center, [cross]: center[cross] + Math.sign(p[cross] - center[cross]) }
        if (blocked(r, side) || blocked(r, neighbor(side, d))) dest = p
        else dest = side
      }
    } else if (blocked(r, target)) {
      dest = (p[axis] - center[axis]) * (target[axis] - center[axis]) < 0 ? center : p
    }
    const amount = Math.min(speed / HZ, distance(p, dest))
    if (amount > 0.001) {
      slide(r, p, angle(p, dest), amount)
      p.moving = true
    }
  }
  strideBoost(p.skills, p.moving, !!d && !p.moving)
}

export function slow(e: Enemy, power: number, until: number) {
  const previous = e.slows.find((s) => s.power === power)
  if (previous) previous.until = Math.max(until, previous.until)
  else e.slows.push({ power, until })
  e.slowUntil = Math.max(e.slowUntil, until)
}

function award(r: Run, amount: number) {
  if (gainEnergy(r.player.skills, amount)) {
    message(r, 'Tuyệt kỹ đã sẵn sàng!')
    zone(r, 'star', r.player, 1.2, 0.5)
  }
}

export function damage(r: Run, e: Enemy, amount: number, origin?: Point) {
  if (e.hp <= 0) return
  if (
    origin &&
    e.kind === 2 &&
    Math.cos(angle(e, origin) - e.angle) > 0.65 &&
    e.stunUntil <= r.tick &&
    !e.attack
  ) {
    zone(r, 'shield', e, 0.5, 0.2)
    return
  }
  const dealt = Math.min(amount, e.hp)
  e.hp -= dealt
  e.hitAt = r.tick
  zone(r, 'hit', e, 0.34, 0.14)
  r.player.damage += dealt
  while (r.player.damage >= energyConfig.threshold) {
    award(r, energyConfig.damage)
    r.player.damage -= energyConfig.threshold
  }
  if (e.hp <= 0) {
    zone(r, 'blast', e, e.boss ? 1.5 : 0.63, 0.32)
    award(r, e.boss ? energyConfig.boss : e.elite ? energyConfig.elite : energyConfig.normal)
  }
}

export function hurt(r: Run, amount: number, origin: Point, push = 0) {
  const p = r.player
  const s = p.skills
  if (s.shieldUntil > r.tick) {
    s.shieldUntil = 0
    s.brokenAt = r.tick
    zone(r, 'shield', p, 0.8, 0.4)
    return
  }
  const absorbed = Math.min(p.armor, amount)
  p.armor -= absorbed
  if (absorbed && !p.armor) s.brokenAt = r.tick
  p.hp = Math.max(0, p.hp - (amount - absorbed))
  p.hitAt = r.tick
  strideBoost(s, false, true)
  const gun = r.weapons[r.slot - 1]!
  if (gun.id === 5 && gun.channel === 'secondary') {
    gun.channel = null
    gun.charge = 0
    message(r, 'Tích điện bị ngắt')
  }
  if (push) {
    if (r.hero === 3) s.passiveAt = r.tick
    slide(r, p, angle(origin, p), push * (r.hero === 3 ? 1 - combat.steadiness : 1))
  }
}
