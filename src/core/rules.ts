import {
  cell,
  directions,
  dirs,
  FIRE_TICKS,
  FUSE,
  HZ,
  key,
  neighbor,
  travelTicks,
  type Actor,
  type Bomb,
  type Dir,
  type Match,
  type Point,
  type Tile,
} from './model'
import { energyConfig, gainEnergy } from './skills'

export function passable(m: Match, p: Point) {
  return m.tiles[p.y]?.[p.x] === 'floor' && !m.bombs.some((b) => key(b) === key(p))
}

// Move on lane centerlines. A turn entered slightly early or late steers
// onto the crossing before turning. Releasing the key always stops motion.
export function move(m: Match, a: Actor, dir?: Dir | null) {
  a.moving = false
  const belt = m.belts.find((t) => key(t) === key(a))
  if (belt && a.hero === 3) a.skills.passiveAt = m.tick
  const drift = a.hero !== 3 ? belt?.dir : undefined
  const speed = dir ? 1 / travelTicks(a) : 0
  const carry = a.strideRemainder
  a.strideRemainder = 0
  dir ??= drift
  if (!dir) return
  const delta = directions[dir]
  const axis = delta.x ? 'x' : 'y'
  const cross = delta.x ? 'y' : 'x'
  const here = cell(a)
  let target = here
  if (a[cross] !== here[cross]) {
    if (!passable(m, neighbor(here, dir))) {
      const next = { ...here, [cross]: here[cross] + Math.sign(a[cross] - here[cross]) }
      if (!passable(m, next) || !passable(m, neighbor(next, dir))) return
      target = next
    }
  } else if ((a[axis] - here[axis]) * delta[axis] >= 0) {
    target = neighbor(here, dir)
    if (!passable(m, target)) {
      a.dir = dir
      return
    }
  }
  const line = a.x !== target.x ? 'x' : 'y'
  const distance = target[line] - a[line]
  a.dir = line === 'x' ? (distance > 0 ? 'right' : 'left') : distance > 0 ? 'down' : 'up'
  const beltSpeed = drift ? (directions[drift][line] * Math.sign(distance) * 1.5) / HZ : 0
  const stride = speed + (speed ? carry : 0) + (speed ? beltSpeed : 1.5 / HZ)
  if (Math.abs(distance) <= stride + 1e-8) {
    a[line] = target[line]
    // Keep the fractional part so small boosts survive lane-center rounding.
    if (speed && (a.skills.boost || a.slow || beltSpeed) && stride - Math.abs(distance) > 1e-8) {
      a.strideRemainder = stride - Math.abs(distance)
    }
  } else a[line] += Math.sign(distance) * stride
  a.moving = true
}

export function ready(m: Match, a: Actor) {
  return (
    m.bombs.filter((b) => b.owner === a.id).length < a.capacity &&
    !m.bombs.some((b) => key(b) === key(a))
  )
}

export const makeBomb = (m: Match, a: Actor): Bomb => ({
  ...cell(a),
  owner: a.id,
  range: a.range,
  explodeAt: m.tick + FUSE,
})

export function place(m: Match, a: Actor) {
  if (!ready(m, a)) return
  const bomb = makeBomb(m, a)
  m.bombs.push(bomb)
  m.events.push({ type: 'place', actor: a.id, ...cell(bomb) })
}

export function blast(m: { tiles: Tile[][] }, b: Bomb): Point[] {
  const points = [cell(b)]
  for (const dir of dirs) {
    let p = cell(b)
    for (let i = 0; i < b.range; ++i) {
      p = neighbor(p, dir)
      const tile = m.tiles[p.y]?.[p.x]
      if (!tile || tile === 'wall' || tile === 'pit') break
      points.push(p)
      if (tile === 'crate' || tile === 'barrier') break
    }
  }
  return points
}

// Resolve each simultaneous wave against one snapshot of the map. Even if
// two rays hit the same crate, neither continues through it in this wave.
function wave(tiles: Tile[][], bombs: Bomb[], time: number) {
  const triggered = new Set(bombs.filter((b) => b.explodeAt <= time))
  const hits = new Map<number, Point & { owner: number }>()
  for (const b of triggered) {
    for (const p of blast({ tiles }, b)) {
      if (!hits.has(key(p))) hits.set(key(p), { ...p, owner: b.owner })
      const next = bombs.find((other) => key(other) === key(p))
      if (next) triggered.add(next)
    }
  }
  return { hits, remaining: bombs.filter((b) => !triggered.has(b)), triggered }
}

// Future blasts for warnings and planning. Model intervening destroyed
// crates as well as bombs ignited early by another bomb.
export function forecast(m: Match, extra?: Bomb) {
  const danger = new Map<number, number>()
  let bombs = extra ? [...m.bombs, extra] : m.bombs
  if (!bombs.length) return danger
  const tiles = m.tiles.map((row) => row.slice())
  while (bombs.length) {
    const time = Math.min(...bombs.map((b) => b.explodeAt))
    for (const wall of m.zones) {
      if (wall.hero === 3 && wall.skill === 'q' && wall.until <= time) tiles[wall.y][wall.x] = 'floor'
    }
    const { hits, remaining } = wave(tiles, bombs, time)
    for (const [k, p] of hits) {
      if (!danger.has(k)) danger.set(k, time)
      tiles[p.y][p.x] = 'floor'
    }
    bombs = remaining
  }
  return danger
}

export function detonate(m: Match) {
  if (!m.bombs.some((b) => b.explodeAt <= m.tick)) return
  const { triggered, hits, remaining } = wave(m.tiles, m.bombs, m.tick)
  m.bombs = remaining
  for (const bomb of triggered) m.events.push({ type: 'explode', ...cell(bomb) })
  m.flames = m.flames.filter((f) => !hits.has(key(f)))
  for (const p of hits.values()) {
    if (m.tiles[p.y][p.x] === 'barrier') {
      m.tiles[p.y][p.x] = 'floor'
      m.zones = m.zones.filter((z) => z.hero !== 3 || z.skill !== 'q' || key(z) !== key(p))
      continue
    }
    m.flames.push({ ...p, until: m.tick + FIRE_TICKS })
    if (m.tiles[p.y][p.x] !== 'crate') continue
    m.tiles[p.y][p.x] = 'floor'
    gainEnergy(m.actors[p.owner].skills, energyConfig.crate)
    m.events.push({ type: 'break', ...cell(p) })
    if (m.random() < 0.48) {
      const kinds = ['bomb', 'range', 'speed'] as const
      m.items.push({ ...p, kind: kinds[Math.floor(m.random() * kinds.length)] })
    }
  }
}

export function contact(m: Match, a: Actor) {
  const flame = m.flames.find((f) => key(f) === key(a))
  if (flame) {
    // All flames born on this tick belong to the same chain reaction.
    // A later wave may hit the same tile before the old flames expire.
    if (a.protectedWave === flame.until) return
    if (a.skills.shieldUntil > m.tick) {
      a.skills.shieldUntil = 0
      a.skills.brokenAt = m.tick
      a.protectedWave = flame.until
      return
    }
    if (flame.owner !== a.id) gainEnergy(m.actors[flame.owner].skills, energyConfig.opponent)
    a.alive = false
    a.moving = false
    m.events.push({ type: 'hit', actor: a.id, x: a.x, y: a.y })
    return
  }
  const index = m.items.findIndex((item) => key(item) === key(a))
  if (index < 0) return
  const item = m.items[index]
  const stat = item.kind === 'bomb' ? 'capacity' : item.kind
  if (a[stat] >= (stat === 'range' ? 6 : 4)) return
  a[stat]++
  gainEnergy(a.skills, energyConfig.item)
  if (a.hero === 1) {
    const times = a.skills.readyAt
    const longer = times.q >= times.e ? 'q' : 'e'
    if (times[longer] > m.tick) {
      times[longer] = Math.max(m.tick, times[longer] - HZ * 2)
      a.skills.passiveAt = m.tick
    }
  }
  m.items.splice(index, 1)
  m.events.push({ type: 'pickup', actor: a.id, ...item })
}
