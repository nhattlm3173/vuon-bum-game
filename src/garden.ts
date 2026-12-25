import Phaser from 'phaser'
import {
  COLS,
  FUSE,
  FIRE_TICKS,
  forecast,
  key,
  warningTicks,
  type GameEvent,
  type Match,
  type Skill,
  type Point,
} from './core'
import type { Run } from './adventure'
import { drawHero, preloadHeroes } from './heroes'
import { Brush, CELL, center, preloadArt } from './render/brush'
import { Scenery } from './render/scenery'
import { bombZones, previewSkill, TrapFlashes } from './render/magic'
import { drawAdventure } from './render/adventure'

type Effect = { start: number; event: GameEvent }

export class Garden extends Phaser.Scene {
  private brush!: Brush
  private scenery!: Scenery
  private fire!: Phaser.GameObjects.Graphics
  private effects: Effect[] = []
  private traps = new TrapFlashes()

  constructor() {
    super('garden')
  }

  preload() {
    this.load.on('loaderror', () => this.game.events.emit('garden-error'))
    preloadArt(this)
    preloadHeroes(this)
  }

  create() {
    if (!this.textures.exists('tiles-svg') || !this.textures.exists('world-svg')) return
    this.brush = new Brush(this)
    this.scenery = new Scenery(this)
    this.fire = this.add.graphics().setDepth(30)
    this.game.events.emit('garden-ready')
  }

  private begin(world: Match | Run) {
    if (!world.tick) {
      this.scenery.bake(world)
      this.effects = []
    }
    this.fire.clear()
    this.brush.begin()
    this.scenery.draw(this.brush, world)
    this.traps.draw(this.brush, world)
  }

  draw(m: Match, roster: number[], skin = 0, preview?: Skill, aim?: Point) {
    this.begin(m)
    const { tick, events } = m
    for (const event of events) if (event.type !== 'hit') this.effects.push({ start: tick, event })
    bombZones(this.brush, m)
    this.drawObjects(m)
    for (const actor of m.actors)
      drawHero(this, this.brush, actor, roster[actor.id], tick, actor.id === 0 ? skin : 0, events)
    this.drawFlames(m)
    this.drawEffects(tick)
    if (preview && m.actors[0].alive) previewSkill(this.brush, m, preview, aim)
    this.brush.end()
  }

  drawRun(run: Run, skin = 0, preview?: Skill, aim?: Point) {
    this.begin(run)
    drawHero(this, this.brush, run.player, run.hero, run.tick, skin)
    drawAdventure(this.brush, run, !!aim)
    if (preview) previewSkill(this.brush, run, preview, aim)
    this.brush.end()
  }

  private drawObjects(m: Match) {
    const { tick } = m
    const danger = forecast(m)
    const warn = warningTicks(m, m.actors[0])
    for (const item of m.items) {
      const x = center(item.x),
        y = center(item.y)
      const phase = tick / 10 + item.x
      this.brush.stamp('shadow', x, y + 29, 4, 0.75)
      this.brush.stamp(item.kind, x, y - 5 + Math.sin(phase) * 4, 5)
      this.brush.stamp('star', x + 28, y - 28, 6, Math.abs(Math.sin(phase)) * 0.54)
    }
    for (const [cell, time] of danger) {
      if (time - tick <= warn) {
        const alpha = 0.7 + 0.25 * Math.cos((time - tick) * 0.4)
        this.brush.stamp('warning', center(cell % COLS), center(Math.floor(cell / COLS)), 8, 1, alpha)
      }
    }
    for (const b of m.bombs) {
      const x = center(b.x),
        y = center(b.y)
      const remaining = (danger.get(key(b)) ?? b.explodeAt) - tick
      const age = tick + FUSE - b.explodeAt
      const pulse = Math.cos(remaining * (remaining > 52 ? 0.18 : 0.45))
      const scale =
        age < 10 ? 0.55 + Math.sin(age * 0.2) * 0.5 : 1 + pulse * (remaining < 52 ? 0.07 : 0.03)
      this.brush.stamp('shadow', x, y + 33, 10)
      this.brush.stamp(remaining < 52 && pulse > 0 ? 'hot' : 'shell', x, y, 11, scale)
      this.brush.stamp(
        'spark',
        x + 38 * scale,
        y - 43 * scale,
        12,
        0.54 + 0.12 * Math.sin(tick),
        1,
        tick * 12,
      )
    }
  }

  private drawFlames({ flames, tick }: Match) {
    const g = this.fire
    if (!flames.length) return
    const active = new Set(flames.map(key))
    // Join neighbors within each color pass to make the whole lethal
    // footprint read as one continuous cross, right up to its final tick.
    for (const [radius, color] of [
      [46, 0xff4922],
      [38, 0xff9422],
      [29, 0xffdf46],
      [18, 0xfffee2],
    ]) {
      g.fillStyle(color)
      for (const f of flames) {
        const x = center(f.x),
          y = center(f.y)
        const cell = key(f)
        const flash = (f.until - tick) / FIRE_TICKS
        const r = radius * (0.83 + 0.17 * flash)
        if (active.has(cell + 1)) g.fillRect(x, y - r * 0.8, CELL, r * 1.6)
        if (active.has(cell + COLS)) g.fillRect(x - r * 0.8, y, r * 1.6, CELL)
        g.fillCircle(x, y, r)
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + tick * 0.082 + cell
          const d = r * (0.64 + Math.sin(i + tick * 0.42) * 0.09)
          g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.43)
        }
      }
    }
  }

  private drawEffects(tick: number) {
    this.effects = this.effects.filter(({ start, event }) => {
      const t = (tick - start) / (event.type === 'place' ? 12 : 29)
      if (t >= 1) return false
      const x = center(event.x),
        y = center(event.y)
      const fade = 1 - t
      if (event.type === 'place' || event.type === 'explode') {
        const scale = event.type === 'place' ? 0.45 + 0.72 * t : 0.35 + t * 1.9
        this.brush.stamp('ring', x, y, 32, scale, fade * fade)
      }
      if (event.type === 'place') return true
      if (event.type === 'pickup') {
        this.brush.stamp(event.kind, x + 19, y - 30 - 60 * t, 34, 0.76, Math.min(1, fade * 3))
        this.brush.stamp('plus', x - 15, y - 30 - 60 * t, 35, 0.72, Math.min(1, fade * 3))
      }
      for (let i = 0; i < 7; i++) {
        const angle = i * 2.4 + start
        const d = 12 + (1 - fade * fade) * (40 + i * 6)
        const px = x + Math.cos(angle) * d
        const py = y + Math.sin(angle) * d - Math.sin(Math.PI * t) * 34
        const wood = event.type === 'break' && i % 2 === 0
        this.brush.stamp(wood ? 'wood' : 'star', px, py, 33, 0.76 * fade, 1, wood ? 270 * t + i * 45 : 0)
      }
      return true
    })
  }
}
