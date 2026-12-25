import type Phaser from 'phaser'
import { COLS, ROWS, key, type Match } from '../core/model'
import type { Run } from '../adventure/model'
import { Brush, CELL, center, direction, drawCell, type Frame } from './brush'

const crates = ['aqua', 'coral', 'honey'] as const
const walls = ['block', 'machine', 'pillar', 'cluster', 'train', 'wafer'] as const
const floors = ['sand', 'plate', 'marble', 'amethyst', 'platform', 'sugar'] as const
const landmarks = [
  'flowers',
  'frond',
  'leaf',
  'gear',
  'lantern',
  'clock',
  'beacon',
  'tower',
  'nova',
] as const

// Bake immovable surfaces to a single canvas each round. Only destructible
// crates, moving machinery, switches and lights need to be drawn each tick.
export class Scenery {
  private board: Phaser.Textures.CanvasTexture
  private gears: { x: number; y: number; scale: number }[] = []
  private lights: { x: number; y: number }[] = []
  private crates: { x: number; y: number; frame: Frame }[] = []
  constructor(private scene: Phaser.Scene) {
    this.board = scene.textures.createCanvas('board', COLS * CELL, ROWS * CELL)!
    scene.add.image(0, 0, 'board').setOrigin(0)
  }

  bake(state: Match | Run) {
    const level = 'level' in state ? state.level : -1
    const theme = 'map' in state ? state.map : Math.floor(level / 3)
    const bridges = new Set('bridges' in state ? state.bridges.map(key) : [])
    this.gears = []
    this.lights = []
    this.crates = []
    const ctx = this.board.context
    ctx.fillStyle = ['#266448', '#222e44', '#6194e1', '#292350', '#37395c', '#c56891'][theme]
    ctx.fillRect(0, 0, this.board.width, this.board.height)

    const cells = (border: boolean, paint: (x: number, y: number) => void) => {
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          if ((!x || !y || x === COLS - 1 || y === ROWS - 1) === border) paint(x, y)
        }
    }
    // Floors first, so adjacent pavement never clips contact shadows.
    cells(false, (x, y) => {
      const id = y * COLS + x
      const tile = state.tiles[y][x]
      const cx = center(x),
        cy = center(y)
      if (tile === 'pit') {
        drawCell(this.scene, ctx, 'sky', cx, cy, 1, 0, 1, id % 2 === 0)
        if (id % 3) drawCell(this.scene, ctx, 'puff', cx + 8, cy + 13, 0.8, 0, 0.46)
        return
      }
      const bridge =
        bridges.has(id) ||
        (level === 6 && state.tiles[y - 1][x] === 'pit' && state.tiles[y + 1][x] === 'pit')
      if (bridge) {
        const vertical = state.tiles[y][x - 1] === 'pit' && state.tiles[y][x + 1] === 'pit'
        drawCell(this.scene, ctx, 'bridge', cx, cy, 1, vertical ? Math.PI / 2 : 0)
        return
      }
      let floor: Frame = floors[theme]
      if (theme === 0 && (x + y) % 2) floor = 'sun'
      if (theme === 1 && (id + level) % 5 === 0) floor = 'grille'
      drawCell(this.scene, ctx, floor, cx, cy, 1, 0, 1, (x * 7 + y) % 5 < 2)
      if (theme === 0 && tile === 'floor' && (x * 7 + y * 11) % 8 === 0)
        drawCell(this.scene, ctx, 'sprig', cx, cy, 1, 0, 1, y % 3 === 0)
      if (theme === 5 && (x + y) % 2 === 0) drawCell(this.scene, ctx, 'swirl', cx, cy, 0.57, 0, 0.16)
      if (tile === 'crate')
        this.crates.push({ x, y, frame: crates[(x + 2 * y + Math.floor(y / 3)) % 3] })
    })
    if ('belts' in state)
      for (const p of state.belts)
        drawCell(this.scene, ctx, 'belt', center(p.x), center(p.y), 1, direction[p.dir])
    if ('blocks' in state)
      for (const b of state.blocks) {
        for (const p of [b.from, b.to]) drawCell(this.scene, ctx, 'tracks', center(p.x), center(p.y))
      }

    cells(false, (x, y) => {
      if (state.tiles[y][x] !== 'wall') return
      const cx = center(x),
        cy = center(y)
      drawCell(this.scene, ctx, walls[theme], cx, cy)
      if (theme === 1) {
        if (level === 4) drawCell(this.scene, ctx, 'lantern', cx, cy - 8, 0.73)
        else this.gears.push({ x: cx, y: cy - 8, scale: 0.73 })
      }
      if (theme === 3) this.lights.push({ x: cx - 7, y: cy - 19 })
      if (level === 1) drawCell(this.scene, ctx, 'frond', cx, cy, 0.76, (x + y) * 0.6)
      if (level === 2) drawCell(this.scene, ctx, 'flowers', cx, cy, 0.85)
      if (level === 7) drawCell(this.scene, ctx, 'tower', cx, cy - 16, 0.8)
    })

    cells(true, (x, y) => {
      const cx = center(x),
        cy = center(y)
      const corner = (x === 0 || x === COLS - 1) && (y === 0 || y === ROWS - 1)
      const angle = !y ? 0 : !x ? -Math.PI / 2 : x === COLS - 1 ? Math.PI / 2 : Math.PI
      const add = (id: Frame, scale = 1, rotation = 0, flip = false) =>
        drawCell(this.scene, ctx, id, cx, cy, scale, rotation, 1, flip)
      const i = x + y
      if (theme === 0) {
        add(corner ? 'corner' : 'hedge', 1, angle, i % 2 === 0)
        if (corner) this.gears.push({ x: cx, y: cy, scale: 1 })
        else if (i % 3 === 1) add('flowers', 1, i * 0.73)
        else if (i % 3 === 2) add('frond', 0.86, angle + 0.7)
      } else if (theme === 1) {
        add(i % 3 && !corner ? 'pipes' : 'edge', 1, angle)
        if (corner || i % 3 === 0) this.gears.push({ x: cx, y: cy, scale: corner ? 1 : 0.74 })
      } else if (theme === 2) {
        add('clouds', 1, 0, i % 2 === 0)
        if (corner || i % 4 === 1) add(corner ? 'tower' : 'beacon', corner ? 1 : 0.74)
      } else if (theme === 3) {
        add('cave', 1, angle)
        if (i % 3 !== 1) add('gems', corner ? 1 : 0.83, angle + Math.PI, i % 2 === 1)
        else add('shard', 0.56, angle + 1)
        this.lights.push({ x: cx, y: cy - 13 })
      } else if (theme === 4) {
        add('tracks', 1, angle)
        if (corner) add('clock')
        else if (i % 5 === 0) add('lantern', 0.75)
      } else {
        add('icing', 1, angle)
        if (corner || i % 3 === 0) add('swirl', corner ? 1 : 0.77, i)
      }
    })

    // A local landmark and matching pennants distinguish each campaign stage.
    if (level >= 0) {
      const emblem = landmarks[level]
      for (const x of [3, 6, 9]) {
        const cx = center(x)
        ctx.fillStyle = ['#2c8055', '#aa4334', '#6554ac'][theme]
        ctx.strokeStyle = '#f7d572'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(cx - 32, 0)
        ctx.lineTo(cx + 32, 0)
        ctx.lineTo(cx + 32, 64)
        ctx.lineTo(cx, 83)
        ctx.lineTo(cx - 32, 64)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        drawCell(this.scene, ctx, emblem, cx, 37, 0.63)
        if (level % 3 === 2) drawCell(this.scene, ctx, 'nova', cx, 66, 0.34)
      }
      this.gears = this.gears.filter(
        (g) => g.y !== center(0) || ![3, 6, 9].some((i) => g.x === center(i)),
      )
    }
    this.board.refresh()
  }

  draw(brush: Brush, state: Match | Run) {
    const { tick } = state
    this.gears.forEach(({ x, y, scale }, i) =>
      brush.stamp('gear', x, y, 1, scale, 1, (i % 2 ? -1 : 1) * tick * 0.18),
    )
    this.lights.forEach(({ x, y }, i) =>
      brush.stamp('star', x, y, 1, 0.51, 0.47 + 0.44 * Math.sin(tick * 0.063 + i)),
    )
    for (const c of this.crates)
      if (state.tiles[c.y][c.x] === 'crate') brush.stamp(c.frame, center(c.x), center(c.y), 1)
    if ('belts' in state)
      for (const b of state.belts) {
        const a = direction[b.dir],
          d = ((tick % 40) - 20) * 0.6
        brush.stamp(
          'arrows',
          center(b.x) + Math.cos(a) * d,
          center(b.y) + Math.sin(a) * d,
          2,
          0.9,
          0.82 + 0.18 * Math.cos((tick * Math.PI) / 20),
          (a * 180) / Math.PI,
        )
      }
  }
}
