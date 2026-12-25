import {
  cell,
  directions,
  dirs,
  HZ,
  key,
  neighbor,
  type Actor,
  type Match,
  type Point,
  type Zone,
} from './model'
import { passable } from './rules'
import { commitSkill, skills, unavailable, type Skill } from './skills'

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const burning = (m: Match, p: Point) => m.flames.some((f) => key(f) === key(p))
const isWall = (z: Zone) => z.hero === 3 && z.skill === 'q'
const isTrap = (z: Zone) => z.hero === 2 && z.skill === 'e'
const occupied = (m: Match, p: Point) =>
  !passable(m, p) ||
  burning(m, p) ||
  m.items.some((i) => key(i) === key(p)) ||
  m.actors.some((a) => a.alive && key(a) === key(p)) ||
  m.zones.some((z) => isTrap(z) && key(z) === key(p))

function locksLane(m: Match, p: Point) {
  // Only adjacent characters can lose their last exit to this block.
  return m.actors.some((a) => {
    if (!a.alive) return false
    const exits = dirs.map((dir) => neighbor(cell(a), dir)).filter((next) => passable(m, next))
    return exits.length === 1 && key(exits[0]) === key(p)
  })
}

function roots(m: Match, a: Actor) {
  let p = cell(a)
  const line: Point[] = []
  for (let i = 0; i < skills[a.hero].e.range; ++i) {
    p = neighbor(p, a.dir)
    if (m.tiles[p.y]?.[p.x] !== 'floor') break
    line.push(p)
  }
  return line
}

function dashEnd(m: Match, a: Actor) {
  let target = cell(a)
  for (let i = 0; i < skills[a.hero].q.range; i++) {
    const next = neighbor(target, a.dir)
    if (!passable(m, next) || burning(m, next)) break
    target = next
  }
  return target
}

export function target(m: Match, a: Actor, skill: Skill, aim?: Point): Point {
  if (a.hero === 0 && skill === 'f') {
    if (aim) return { x: aim.x, y: aim.y }
    const enemies = m.actors.filter((b) => b !== a && b.alive && distance(a, b) <= skills[0].f.range)
    const nearest = enemies.sort((u, v) => distance(a, u) - distance(a, v))[0] ?? a
    return { x: nearest.x, y: nearest.y }
  }
  if (a.hero === 2 && skill === 'e' && aim) return cell(aim)
  return neighbor(cell(a), a.dir)
}

/** Empty string means that this exact cast would succeed right now. */
export function skillReason(m: Match, a: Actor, slot: Skill, aim?: Point) {
  if (!a.alive) return 'Đã bị loại'
  if (m.result) return 'Trận đấu đã kết thúc'
  const reason = unavailable(a.skills, slot, m.tick)
  if (reason) return reason
  if (a.dash) return 'Đang lướt'
  if (a.hero === 0 && slot === 'q' && key(dashEnd(m, a)) === key(a)) return 'Đường lướt bị chặn'
  if (a.hero === 1 && slot === 'e' && !roots(m, a).length) return 'Phía trước bị chặn'
  const p = target(m, a, slot, aim)
  const trap = a.hero === 2 && slot === 'e'
  const wall = a.hero === 3 && slot === 'q'
  if ((trap || (a.hero === 0 && slot === 'f')) && distance(a, p) > skills[a.hero][slot].range + 1e-8)
    return 'Ngoài tầm'
  if ((trap || wall) && occupied(m, p)) return 'Cần một ô trống'
  if (trap && m.zones.some((z) => isTrap(z) && z.owner === a.id)) return 'Đã có bẫy'
  if (wall) {
    const limit = a.skills.fortressUntil > m.tick ? 2 : 1
    if (m.zones.filter((z) => z.owner === a.id && isWall(z)).length >= limit) return 'Đã đủ tường'
    if (locksLane(m, p)) return 'Không thể chặn lối thoát cuối'
  }
  return ''
}

// For the short electric pulse and shove, both adjacent corners must be
// clear. A diagonal target may not be reached through a stone pillar.
function lineClear(m: Match, from: Point, to: Point) {
  const a = cell(from),
    b = cell(to)
  const solid = (x: number, y: number) => ['wall', 'barrier', 'pit'].includes(m.tiles[y]?.[x])
  return !solid(a.x, b.y) && !solid(b.x, a.y)
}

function shove(m: Match, a: Actor) {
  const d = directions[a.dir]
  for (const b of m.actors) {
    const range = distance(a, b)
    if (a === b || !b.alive || range > skills[a.hero].e.range) continue
    const dot = d.x * (b.x - a.x) + d.y * (b.y - a.y)
    if (dot < range * Math.SQRT1_2 || !lineClear(m, a, b)) continue
    const dest = neighbor(cell(b), a.dir)
    if (occupied(m, dest)) continue
    // A target may be partway between centers. Never move it more than
    // one tile, and keep its feet on the same lane.
    const axis = d.x ? 'x' : 'y'
    if (distance(b, dest) <= 1) Object.assign(b, dest)
    else b[axis] += d[axis]
    b.dash = undefined
    b.strideRemainder = 0
  }
}

export function cast(m: Match, a: Actor, skill: Skill, aim?: Point) {
  if (skillReason(m, a, skill, aim)) return false
  const { hero, skills: s } = a
  const { radius, delay, duration } = skills[hero][skill]
  const active = m.tick + Math.round(delay * HZ)
  const until = active + Math.round(duration * HZ)
  const zone = (p: Point) =>
    m.zones.push({
      x: p.x,
      y: p.y,
      owner: a.id,
      hero,
      skill,
      start: m.tick,
      active,
      until,
      radius,
      dir: a.dir,
    })
  commitSkill(s, skill, m.tick)
  if (hero === 0 && skill === 'q') {
    a.dash = { target: dashEnd(m, a), dir: a.dir, until }
    a.strideRemainder = 0
  } else if (hero === 0 && skill === 'e') {
    zone(cell(a))
  } else if ((hero === 0 && skill === 'f') || (hero === 2 && skill === 'e')) {
    zone(target(m, a, skill, aim))
  } else if (hero === 1 && skill === 'q') {
    s.shieldUntil = until
  } else if (hero === 1 && skill === 'e') {
    roots(m, a).forEach(zone)
  } else if (hero === 3 && skill === 'q') {
    const p = target(m, a, skill)
    m.tiles[p.y][p.x] = 'barrier'
    zone(p)
    if (s.fortressUntil > m.tick && m.zones.filter((z) => isWall(z) && z.owner === a.id).length < 2) {
      s.readyAt.q = m.tick
    }
  } else if (hero === 3 && skill === 'e') {
    zone(a)
    shove(m, a)
  } else if (hero === 3 && skill === 'f') {
    s.shieldUntil = s.fortressUntil = until
    s.readyAt.q = m.tick
  } else {
    zone(a)
  }
  return true
}

export function dash(m: Match, a: Actor) {
  const { dir, target, until } = a.dash!
  const d = directions[dir]
  const axis = d.x ? 'x' : 'y'
  const other = d.x ? 'y' : 'x'
  const speed = skills[0].q.range / (skills[0].q.duration * HZ)
  // Center before changing lanes. Recheck every step, as another character
  // may have placed a bomb or a wall since the cast began.
  const line = a[other] === target[other] ? axis : other
  const gap = target[line] - a[line]
  const next = { x: a.x, y: a.y }
  next[line] += Math.sign(gap) * Math.min(speed, Math.abs(gap))
  const blocked = key(next) !== key(a) && (!passable(m, cell(next)) || burning(m, next))
  a.moving = !blocked
  a.dir = dir
  if (!blocked) Object.assign(a, next)
  if (blocked || m.tick + 1 >= until || distance(a, target) < 1e-8) {
    if (distance(a, target) < 1e-8) Object.assign(a, target)
    a.dash = undefined
  }
}

export function expireZones(m: Match) {
  m.zones = m.zones.filter((z) => {
    if (z.until > m.tick) return true
    if (isWall(z)) m.tiles[z.y][z.x] = 'floor'
    return false
  })
  for (const a of m.actors) {
    a.slows = a.slows.filter((s) => s.until > m.tick)
    a.slow = Math.max(0, ...a.slows.map((s) => s.power))
  }
}

function slow(m: Match, a: Actor, power: number, seconds: number) {
  // Zones are checked after movement, so the first slowed step is next tick.
  const until = m.tick + 1 + Math.round(seconds * HZ)
  const existing = a.slows.find((s) => s.power === power)
  if (existing) existing.until = Math.max(existing.until, until)
  else a.slows.push({ power, until })
  a.slow = Math.max(a.slow, power)
}

export function affectZones(m: Match) {
  for (const z of m.zones) {
    if (z.hero === 2 && z.skill === 'f') {
      const caster = m.actors[z.owner]
      z.x = caster.x
      z.y = caster.y
    }
    if (m.tick < z.active) continue
    for (const a of m.actors) {
      if (!a.alive || a.id === z.owner || z.affected?.includes(a.id)) continue
      const inside = distance(a, z) <= z.radius
      if (z.hero === 0 && z.skill === 'f' && inside) {
        slow(m, a, 0.25, 2)
        ;(z.affected ??= []).push(a.id)
      } else if (z.hero === 1 && z.skill === 'e' && key(a) === key(z)) {
        slow(m, a, 0.3, 1)
      } else if (z.hero === 1 && z.skill === 'f' && inside) {
        slow(m, a, 0.25, 1 / HZ)
      } else if (
        z.hero === 2 &&
        z.skill === 'q' &&
        m.tick === z.active &&
        inside &&
        lineClear(m, z, a)
      ) {
        slow(m, a, 0.25, 0.8)
      } else if (isTrap(z) && key(a) === key(z)) {
        slow(m, a, 0.35, 1.2)
        z.until = m.tick
        break
      } else if (z.hero === 2 && z.skill === 'f' && inside) {
        slow(m, a, 0.35, 1.5)
        ;(z.affected ??= []).push(a.id)
      }
    }
  }
  m.zones = m.zones.filter((z) => z.until > m.tick)
}

export function warningTicks(m: Match, a: Actor) {
  const early = m.zones.some(
    (z) => z.owner === a.id && ((z.hero === 0 && z.skill === 'e') || (z.hero === 1 && z.skill === 'f')),
  )
  return Math.round(HZ * (early ? (a.hero === 0 ? 0.8 : 1.3) : 0.6))
}
