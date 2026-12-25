import type { Dir, Point } from '../core/model'
import type { Skill, SkillState } from '../core/skills'

export type RunInput = {
  dir?: Dir | null
  aim?: Point
  skill?: Skill
  primary?: boolean
  secondary?: boolean
  interact?: boolean
  reload?: boolean
  slot?: 1 | 2
  paused?: boolean
}

export type Gun = {
  id: number
  ammo: number
  reserve: number
  reloadAt: number
  secondaryAt: number
  readyAt: number
  charge: number
  channel: 'primary' | 'secondary' | null
  burst: number
  nextAt: number
}

export type Player = Point & {
  hp: number
  armor: number
  skills: SkillState
  dir: Dir
  moving: boolean
  hitAt: number
  fireAt: number
  damage: number
  dash: null | { dir: Dir; until: number; hit: number[] }
}

export type Enemy = Point & {
  id: number
  kind: number
  hp: number
  maxHp: number
  elite: boolean
  boss: boolean
  phase: number
  angle: number
  hitAt: number
  jumpAt: number
  pushedAt?: number
  stunUntil: number
  rootUntil: number
  slowUntil: number
  slows: { power: number; until: number }[]
  luredUntil: number
  attack: null | {
    kind: 'line' | 'jump' | 'burst' | 'blast' | 'melee'
    target: Point
    radius: number
    at: number
  }
  nextAt: number
  pattern: number
  waypoint: Point | null
  recovering?: boolean
}

export type Shot = Point & {
  weapon: number
  secondary: boolean
  angle: number
  radius: number
  speed: number
  damage: number
  distance: number
  range: number
  start: number
  returning: boolean
  hit: number[]
}

export type Zone = Point & {
  kind:
    | 'star'
    | 'lamp'
    | 'rain'
    | 'roots'
    | 'garden'
    | 'pulse'
    | 'trap'
    | 'storm'
    | 'push'
    | 'ice'
    | 'pin'
    | 'foam'
    | 'blast'
    | 'hit'
    | 'slash'
    | 'heal'
    | 'shield'
    | 'warn'
  angle: number
  radius: number
  start: number
  at: number
  until: number
  hit: number[]
}

export type Item = Point & {
  kind: 'weapon' | 'core' | 'health' | 'chest'
  weapon: number
  stored?: Gun
}

export type Block = Point & { from: Point; to: Point; nextAt: number; moving: boolean }
export type Run = {
  level: number
  hero: number
  player: Player
  tick: number
  slot: 1 | 2
  weapons: [Gun, Gun | null]
  aim: Point
  enemies: Enemy[]
  tiles: ('wall' | 'floor' | 'pit')[][]
  switches: Point[]
  doors: Point[]
  walls: (Point & { hp: number; until: number })[]
  blocks: Block[]
  items: Item[]
  shots: Shot[]
  zones: Zone[]
  goal: string
  prompt: string
  message: string
  messageUntil: number
  exit: Point
  open: boolean
  result: null | 'win' | 'lose'
  swap: Item | null
}
