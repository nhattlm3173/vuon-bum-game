import {
  cell,
  dirs,
  HZ,
  key,
  neighbor,
  travelTicks,
  type Actor,
  type Dir,
  type Input,
  type Match,
  type Point,
} from './model'
import { blast, forecast, makeBomb, passable, ready } from './rules'
import { skillReason } from './abilities'
import type { Skill } from './skills'

type Route = Point & { first?: Dir; steps: number }
const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

// One breadth-first search from the bot, recording the first steering
// action for every reachable destination. Cross predicted fire lanes only
// during an escape and only if there is time to clear the tile.
function routes(m: Match, a: Actor, danger: Map<number, number>) {
  const paths: Route[] = [{ ...cell(a), steps: 0 }]
  const seen = new Set([key(a), ...m.flames.map(key)])
  const escaping = danger.has(key(a))
  const stride = travelTicks(a)
  const offset = Math.floor(m.random() * dirs.length)
  for (let i = 0; i < paths.length; i++) {
    const prev = paths[i]
    for (let j = 0; j < dirs.length; j++) {
      const dir = dirs[(offset + j) % dirs.length]
      const p = neighbor(prev, dir)
      const k = key(p)
      if (seen.has(k) || !passable(m, p)) continue
      seen.add(k)
      const steps = prev.steps + 1
      const time = danger.get(k)
      if (time !== undefined && (!escaping || m.tick + stride * (steps + 0.5) >= time)) continue
      paths.push({ ...p, steps, first: prev.first ?? dir })
    }
  }
  return paths
}

function escape(m: Match, a: Actor, danger: Map<number, number>) {
  if ((danger.get(key(a)) ?? Infinity) <= m.tick + travelTicks(a) / 2) return
  return routes(m, a, danger).find((p) => p.first && !danger.has(key(p)))?.first
}

function target(m: Match, p: Route, a: Actor, enemies: Actor[]) {
  const near = Math.min(...enemies.map((other) => distance(p, other)))
  let score = -near * 0.75
  // Steer around visible traps, roots and pending bombardments. Keep
  // these traversable if they are the only way out of a lethal blast.
  for (const zone of m.zones) {
    if (zone.owner === a.id || zone.hero === 3 || (zone.hero === 0 && zone.skill === 'e')) continue
    if (Math.hypot(zone.x - p.x, zone.y - p.y) <= zone.radius) score -= 8
  }
  if (
    dirs.some((dir) => {
      const tile = neighbor(p, dir)
      return m.tiles[tile.y][tile.x] === 'crate'
    })
  )
    score += 4
  if (
    m.items.some(
      (item) =>
        key(item) === key(p) &&
        (item.kind === 'range' ? a.range < 6 : item.kind === 'speed' ? a.speed < 4 : a.capacity < 4),
    )
  )
    score += 9
  return score - p.steps * 0.59 + m.random() * 0.55
}

export function botInput(m: Match, a: Actor): Input {
  // Finish moving to the next junction unless another character just
  // blocked it with a bomb, in which case retreat to the previous center.
  if (!Number.isInteger(a.x) || !Number.isInteger(a.y)) {
    const next = neighbor(a, a.dir)
    const target = {
      x: next.x > a.x ? Math.ceil(a.x) : Math.floor(a.x),
      y: next.y > a.y ? Math.ceil(a.y) : Math.floor(a.y),
    }
    if (key(a) === key(target) || passable(m, target)) return { dir: a.dir }
    return { dir: dirs[(dirs.indexOf(a.dir) + 2) % dirs.length] }
  }

  const danger = forecast(m)
  if (danger.has(key(a))) {
    const dir = escape(m, a, danger)
    if (dir) return { dir }
    // If trapped, take the route that buys the most time. A crate may
    // disappear or a lingering flame may clear while we move.
    const exits = dirs.filter(
      (d) => passable(m, neighbor(a, d)) && !m.flames.some((f) => key(f) === key(neighbor(a, d))),
    )
    const deadline = (d: Dir) => danger.get(key(neighbor(a, d))) ?? Infinity
    return { dir: exits.sort((u, v) => deadline(v) - deadline(u))[0] }
  }

  const enemies = m.actors.filter((other) => other.alive && other !== a)
  if (ready(m, a)) {
    const bomb = makeBomb(m, a)
    const hits = blast(m, bomb)
    const attacks = hits.some((p) => enemies.some((other) => key(other) === key(p)))
    const breaks = hits.some((p) => m.tiles[p.y][p.x] === 'crate' && !danger.has(key(p)))
    if (attacks || breaks) {
      const exit = escape(m, a, forecast(m, bomb))
      if (exit) return { bomb: true, dir: exit }
    }
  }

  let best = -Infinity
  let dir: Dir | undefined
  for (const path of routes(m, a, danger)) {
    if (!path.first) continue
    const score = target(m, path, a, enemies)
    if (score > best) {
      best = score
      dir = path.first
    }
  }
  return { dir }
}

// Let players learn the bomb controls in the opening seconds. Each bot
// then chooses skills on its own reaction cycle, without drawing from the
// random stream used for pathfinding and drops.
export function botSkill(m: Match, a: Actor, input: Input): Input {
  if (m.tick < 12 * HZ || (m.tick + a.id * 4) % 8 || a.dash) return input
  const distanceTo = (p: Point) => Math.hypot(a.x - p.x, a.y - p.y)
  const foe = m.actors.filter((b) => b.alive && b !== a).sort((b, c) => distanceTo(b) - distanceTo(c))[0]
  if (!foe) return input
  const near = distanceTo(foe)
  const time = (forecast(m).get(key(a)) ?? Infinity) - m.tick
  const attempt = (skill: Skill, aim?: Point) => {
    if (skillReason(m, a, skill, aim)) return false
    input.skill = skill
    input.aim = aim
    return true
  }
  if (a.hero === 0) {
    if (near <= 5 && attempt('f', foe)) return input
    if (time < HZ && input.dir && attempt('q')) return input
    if (time < HZ * 2) attempt('e')
  } else if (a.hero === 1) {
    if (time < HZ * 0.5 && attempt('q')) return input
    if (near < 3 && attempt('f')) return input
    if (near < 3) attempt('e')
  } else if (a.hero === 2) {
    if (near <= 2.5 && attempt('f')) return input
    if (near <= 1.5 && attempt('q')) return input
    if (near <= 4) attempt('e', neighbor(cell(foe), foe.dir))
  } else {
    if (time < HZ && attempt('f')) return input
    if (near <= 1.5 && attempt('e')) return input
    if (time === Infinity && !input.bomb && near < 3) attempt('q')
  }
  return input
}
