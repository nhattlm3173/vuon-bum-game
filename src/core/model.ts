import { board, type Belt } from './maps'
import { createSkills, type Skill, type SkillState } from './skills'

export const COLS = 13
export const ROWS = 11
export const HZ = 60
export const ROUND_TICKS = 180 * HZ
export const FUSE = 2 * HZ
export const FIRE_TICKS = 24

export const directions = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const

export type Dir = keyof typeof directions
export const dirs = Object.keys(directions) as Dir[]
export type Input = { dir?: Dir | null; bomb?: boolean; skill?: Skill; aim?: Point }
export type Tile = 'floor' | 'wall' | 'crate' | 'pit' | 'barrier'
export type Kind = 'bomb' | 'range' | 'speed'
export type Point = { x: number; y: number }
export type Actor = Point & {
  id: number
  hero: number
  skills: SkillState
  slow: number
  slows: { power: number; until: number }[]
  protectedWave: number
  strideRemainder: number
  dash?: { dir: Dir; until: number; target: Point }
  alive: boolean
  dir: Dir
  moving: boolean
  capacity: number
  range: number
  speed: number
}
export type Bomb = Point & { owner: number; range: number; explodeAt: number }
export type Flame = Point & { until: number; owner: number }
export type Zone = Point & {
  owner: number
  hero: number
  skill: Skill
  start: number
  active: number
  until: number
  radius: number
  dir: Dir
  affected?: number[]
}
export type Item = Point & { kind: Kind }
export type GameEvent = Point &
  (
    | { type: 'place' | 'hit'; actor: number }
    | { type: 'pickup'; actor: number; kind: Kind }
    | { type: 'explode' | 'break' }
  )
export type Match = {
  map: number
  belts: Belt[]
  bridges: Point[]
  zones: Zone[]
  tiles: Tile[][]
  actors: Actor[]
  bombs: Bomb[]
  flames: Flame[]
  items: Item[]
  events: GameEvent[]
  tick: number
  result: null | { reason: 'last' | 'timeout' | 'draw'; winner: number | null }
  random: () => number
}

// Every interaction uses the tile under the character's feet.
export const cell = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) })
export const key = (p: Point) => Math.round(p.y) * COLS + Math.round(p.x)
export const neighbor = (p: Point, dir: Dir): Point => ({
  x: p.x + directions[dir].x,
  y: p.y + directions[dir].y,
})
export const travelTicks = (a: Actor) =>
  [0, 15, 13, 12, 10][a.speed] / ((1 - a.slow) * (a.skills.boost ? 1.06 : 1))

function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

export function createMatch(seed = Math.random() * 0x100000000, map = 0, roster = [0, 1, 2]): Match {
  const random = randomStream(seed)
  const spawns = [
    { x: 1, y: 1 },
    { x: COLS - 2, y: 1 },
    { x: COLS - 2, y: ROWS - 2 },
  ]
  const actors = spawns.map((p, id): Actor => ({
    ...p,
    id,
    hero: roster[id],
    skills: createSkills(roster[id]),
    slow: 0,
    slows: [],
    protectedWave: -1,
    strideRemainder: 0,
    alive: true,
    dir: 'down',
    moving: false,
    capacity: 1,
    range: 2,
    speed: 1,
  }))
  return {
    ...board(map, spawns, random),
    map,
    actors,
    bombs: [],
    flames: [],
    items: [],
    zones: [],
    events: [],
    tick: 0,
    result: null,
    random,
  }
}
