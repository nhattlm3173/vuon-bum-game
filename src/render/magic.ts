import { cell, key, neighbor, skillReason, skills, type Match, type Point, type Skill } from '../core'
import { target } from '../core/abilities'
import { combat, skillReason as runReason, type Run, type Zone } from '../adventure'
import { angle, blocked, cardinal } from '../adventure/world'
import { Brush, CELL, center, direction, TAU } from './brush'

const colors = [0x8755ee, 0x099f69, 0x0676d8, 0xea9824]
const deg = 180 / Math.PI

// Consumed traps disappear from the simulation immediately. Keep the last
// expiry separately so a trigger flashes, but a natural timeout does not.
export class TrapFlashes {
  private active = new Map<number, number>()
  private flashes = new Map<number, number>()
  draw(b: Brush, world: Match | Run) {
    const { tick } = world
    if (tick === 0) {
      this.active.clear()
      this.flashes.clear()
    }
    for (const z of world.zones) {
      if ('kind' in z ? z.kind === 'trap' : z.hero === 2 && z.skill === 'e') {
        if (!this.active.has(key(z))) this.active.set(key(z), z.until)
      }
    }
    for (const [k, expires] of this.active) {
      if (
        world.zones.some(
          (z) =>
            key(z) === k &&
            z.until > tick &&
            ('kind' in z ? z.kind === 'trap' : z.hero === 2 && z.skill === 'e'),
        )
      )
        continue
      if (expires > tick) this.flashes.set(k, tick)
      this.active.delete(k)
    }
    for (const [k, at] of this.flashes) {
      const x = center(k % world.tiles[0].length),
        y = center(Math.floor(k / world.tiles[0].length))
      const t = (tick - at) / 18
      if (t >= 1) {
        this.flashes.delete(k)
        continue
      }
      b.air.lineStyle(7, 0x16cffa, 1 - t).strokeCircle(x, y, 35 + t * 42)
      for (let i = 0; i < 4; i++)
        b.stamp(
          'bolt',
          x + Math.cos((i * TAU) / 4) * 38,
          y + Math.sin((i * TAU) / 4) * 38,
          33,
          0.59,
          1 - t,
          i * 90 + 86,
        )
    }
  }
}

function fan(b: Brush, x: number, y: number, r: number, a: number, color: number, alpha: number) {
  b.ground
    .fillStyle(color, 0.14 * alpha)
    .slice(x, y, r, a - Math.PI / 4, a + Math.PI / 4)
    .fillPath()
  b.warning
    .lineStyle(6, color, alpha)
    .beginPath()
    .arc(x, y, r, a - Math.PI / 4, a + Math.PI / 4)
    .strokePath()
}

export function previewSkill(b: Brush, world: Match | Run, skill: Skill, aim?: Point) {
  const run = 'player' in world
  const p = run ? world.player : world.actors[0]
  const hero = p.skills.hero
  const cfg = skills[hero][skill]
  const invalid = run ? runReason(world, skill) : skillReason(world, world.actors[0], skill, aim)
  const color = invalid ? 0xe44754 : colors[hero]
  const dir = run && hero !== 0 ? cardinal(p, world.aim) : p.dir
  const x = center(p.x),
    y = center(p.y)
  const g = b.warning
  function ring(c: Point, r: number) {
    g.lineStyle(7, 0xffffff, 0.82).strokeCircle(center(c.x), center(c.y), r * CELL)
    g.lineStyle(4, color, 1).strokeCircle(center(c.x), center(c.y), r * CELL)
    g.fillStyle(color, 0.11).fillCircle(center(c.x), center(c.y), r * CELL)
  }
  function box(q: Point) {
    const px = center(q.x) - 44,
      py = center(q.y) - 44
    g.fillStyle(color, 0.2).fillRoundedRect(px, py, 88, 88, 14)
    g.lineStyle(6, color).strokeRoundedRect(px, py, 88, 88, 14)
  }
  if ((hero === 0 && skill === 'f') || (hero === 2 && skill === 'e')) {
    const q = run ? world.aim : target(world, world.actors[0], skill, aim)
    ring(p, cfg.range)
    if (hero === 2) box(cell(q))
    else ring(q, cfg.radius)
  } else if (hero === 3 && skill === 'e') {
    fan(b, x, y, cfg.range * CELL, run ? angle(p, world.aim) : direction[dir], color, 1)
  } else if (cfg.range) {
    let at = cell(p)
    for (let i = 0; i < cfg.range; i++) {
      at = neighbor(at, dir)
      const stop = run
        ? blocked(world, at)
        : world.tiles[at.y]?.[at.x] !== 'floor' ||
          (hero === 0 && [...world.flames, ...world.bombs].some((v) => key(v) === key(at)))
      if (!stop || !i) box(at)
      if (stop) break
    }
  } else if (!run && hero === 0 && skill === 'e') box(cell(p))
  else ring(p, cfg.radius || 0.56)
}

export function barrier(b: Brush, p: Point, until: number, tick: number, hp = combat.wallHp) {
  const x = center(p.x),
    y = center(p.y)
  b.stamp('barrier', x, y, 7, 1, until - tick < 30 ? 0.8 + 0.2 * Math.cos(tick * 0.55) : 1)
  if (hp < combat.wallHp) {
    const g = b.warning.lineStyle(4, 0x755331)
    g.beginPath()
      .moveTo(x + 17, y - 37)
      .lineTo(x + 8, y - 21)
      .lineTo(x + 17, y - 17)
      .lineTo(x + 3, y - 2)
    if (hp < combat.wallHp / 2) g.lineTo(x + 7, y + 10).lineTo(x - 15, y + 32)
    g.strokePath()
  }
}

type ZoneView = Omit<Zone, 'hit'>
const zones: Record<number, Partial<Record<Skill, ZoneView['kind']>>> = {
  0: { e: 'lamp', f: 'rain' },
  1: { e: 'roots', f: 'garden' },
  2: { q: 'pulse', e: 'trap', f: 'storm' },
  3: { e: 'push' },
}

export function bombZones(b: Brush, m: Match) {
  for (const z of m.zones) {
    if (z.hero === 3 && z.skill === 'q') {
      barrier(b, z, z.until, m.tick)
      continue
    }
    const kind = zones[z.hero][z.skill]
    if (kind)
      drawZone(
        b,
        {
          ...z,
          kind,
          at: z.active,
          angle: direction[z.dir],
          radius: kind === 'push' ? skills[3].e.range : z.radius,
        },
        m.tick,
      )
  }
}

export function drawZone(b: Brush, z: ZoneView, tick: number) {
  const x = center(z.x),
    y = center(z.y),
    r = z.radius * CELL
  const g = b.ground
  const age = tick - z.at
  const life = Math.max(0, age / Math.max(1, z.until - z.at))
  const fade = 1 - life
  const wave = 0.5 + 0.5 * Math.sin(tick * 0.17)
  const circle = (color: number, alpha = 0.8, size = r) => {
    g.fillStyle(color, 0.14 * alpha).fillCircle(x, y, size)
    g.lineStyle(6, color, alpha).strokeCircle(x, y, size)
    g.lineStyle(2, 0xffffff, alpha).strokeCircle(x, y, size - 3)
  }
  if (age < 0) {
    circle(z.kind === 'rain' ? 0x9047e9 : 0x0669c9)
    g.lineStyle(6, 0xffb541).strokeCircle(x, y, (r * -age) / (z.at - z.start))
    b.stamp(z.kind === 'rain' ? 'nova' : 'bolt', x, y, 4, 0.7 + 0.21 * wave)
    return
  }
  switch (z.kind) {
    case 'rain':
      circle(0x9160f6)
      for (let i = 0; i < 12; i++) {
        const t = ((age + i * 13) % 31) / 31
        const a = i * 2.4,
          d = r * (0.25 + (0.66 * (i % 5)) / 4)
        const px = x + Math.cos(a) * d,
          py = y + Math.sin(a) * d
        const fy = py - 72 * (1 - t)
        const fx = px + 18 * (1 - t)
        b.air.lineStyle(7, 0x9866e8, 0.55).lineBetween(fx, fy, fx + 6, fy - 24)
        b.stamp('nova', fx, fy, 33, 0.46, 0.92, t * 180)
      }
      break
    case 'lamp':
      b.stamp('ring', x, y + 23, 4, 1, 0.85).setScale(0.97, 0.39)
      b.stamp('lamp', x, y - 6 * wave, 6)
      for (const side of [-1, 1]) {
        b.stamp('nova', x + side * 43, y - 4 - 11 * wave, 7, 0.29)
        b.stamp('star', x + side * 41, y - 27 - 6 * wave, 7, 0.51 * wave)
      }
      break
    case 'garden':
      circle(0x13b56b, 0.78 + 0.17 * wave)
      for (let i = 0; i < 18; i++) {
        const a = (TAU * i) / 18 + tick * 0.005
        const d = r - 7 - 11 * Math.sin(i + age * 0.09)
        b.stamp(
          i % 3 ? 'leaf' : 'flowers',
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          4,
          i % 3 ? 0.57 : 0.46 + 0.11 * wave,
          0.88,
          a * deg,
        )
      }
      break
    case 'roots':
      g.fillStyle(0x34ba58, 0.25).fillRoundedRect(x - 46, y - 46, 92, 92, 13)
      b.stamp('roots', x, y, 4, 0.94 + wave * 0.05, Math.min(1, fade * 9))
      break
    case 'pulse':
    case 'storm': {
      const alpha = z.kind === 'pulse' ? fade : 0.92
      const size = z.kind === 'pulse' ? r * Math.min(1, (age + 2) / 8) : r
      circle(0x158feb, alpha, size)
      for (let j = 0; j < 3; j++) {
        for (const [width, color] of [
          [9, 0x0478df],
          [4, 0xc1ffff],
        ]) {
          g.lineStyle(width, color, alpha).beginPath()
          for (let i = 0; i < 17; i++) {
            const a = (j * TAU) / 3 + i * 0.095 + tick * 0.037
            const d = size - 12 + Math.sin(4 * a + tick * 0.27) * 8 + Math.cos(i * 2.1 + age * 0.24) * 6
            const px = x + Math.cos(a) * d,
              py = y + Math.sin(a) * d
            if (i === 0) g.moveTo(px, py)
            else g.lineTo(px, py)
          }
          g.strokePath()
        }
      }
      break
    }
    case 'trap':
      circle(0x15beec, 0.48 + 0.42 * wave, 37)
      b.stamp('trap', x, y, 5)
      b.stamp('star', x + 12, y - 7, 6, 0.52 * wave)
      break
    case 'push':
    case 'slash': {
      const push = z.kind === 'push'
      const color = push ? 0x10b3c4 : z.radius > 1 ? 0x347cff : 0xff5d4c
      for (let i = 0; i < 3; i++) {
        const d = r * Math.max(0.12, 0.62 + life * 0.38 - i * 0.15)
        fan(b, x, y, d, z.angle, color, fade)
        b.air
          .lineStyle(3, 0xffffff, fade)
          .beginPath()
          .arc(x, y, d - 5, z.angle - 0.65, z.angle + 0.65)
          .strokePath()
      }
      if (push)
        for (const side of [-1, 1]) {
          const a = z.angle + side * 0.43
          b.stamp('armor', x + Math.cos(a) * 47, y + Math.sin(a) * 47, 29, 0.42, fade, a * deg + 90)
        }
      break
    }
    case 'ice':
    case 'pin':
    case 'foam':
      circle(z.kind === 'pin' ? 0x965cea : 0x3099ef)
      if (z.kind === 'ice')
        for (let i = 0; i < 8; i++)
          b.stamp(
            'shard',
            x + Math.cos((i * TAU) / 8) * r,
            y + Math.sin((i * TAU) / 8) * r,
            4,
            0.49,
            0.89,
            45 * i + 90,
          )
      else if (z.kind === 'pin') b.stamp('arrow', x, y - 9, 4, 0.9, 1, 112)
      else b.stamp('bubble', x, y, 4, 0.86 + 0.1 * wave)
      break
    case 'warn':
      circle(0xf64273, 0.6 + 0.4 * wave)
      break
    case 'blast':
      circle(0xff9840, fade, r * (0.4 + 0.6 * life))
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7
        b.stamp(
          'spark',
          x + Math.cos(a) * r * life,
          y + Math.sin(a) * r * life,
          33,
          fade * 0.8,
          fade,
          age * 8,
        )
      }
      break
    case 'shield':
      b.stamp('armor', x, y - 24, 34, 0.8, fade)
      break
    case 'heal':
      b.stamp('plus', x + 18, y - 17 - life * 57, 34, 1, fade)
      break
    case 'hit':
      b.stamp('spark', x, y - 23, 34, 0.92, fade, age * 13)
      break
    case 'star':
      b.stamp('star', x, y - 23, 34, z.radius * 1.6, fade)
      break
  }
}
