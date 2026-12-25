import type Phaser from 'phaser'
import type { Actor, GameEvent } from './core'
import type { Player } from './adventure/model'
import { Brush, center, direction, TAU } from './render/brush'
import { energyConfig } from './core/skills'

export function preloadHeroes(scene: Phaser.Scene) {
  for (let i = 0; i < 4; i++)
    for (let s = 0; s <= 2; s++) {
      const name = 'hero' + i + (s ? '-' + s : '')
      scene.load.spritesheet(name, './art/' + name + '.webp', { frameWidth: 240, frameHeight: 240 })
    }
}

function makeActor(scene: Phaser.Scene, id: number) {
  const body = scene.add.image(0, 0, 'hero0').setOrigin(0.5, 0.95)
  const shadow = scene.add.ellipse(0, 0, 65, 20, 0x302339, 0.31).setDepth(20)
  const marker = scene.add.graphics().setDepth(50)
  const color = id === 0 ? 0x33f6f4 : 0xff6160
  marker
    .lineStyle(4, 0x132449)
    .fillStyle(color)
    .fillTriangle(-15, -11, 15, -11, 0, 4)
    .strokeTriangle(-15, -11, 15, -11, 0, 4)
  const ring = scene.add.ellipse(0, 0, 78, 30).setStrokeStyle(5, color).setDepth(20.1)
  return { body, shadow, marker, ring, hit: -100, placed: -100, distance: 0, dash: -100 }
}
const pools = new WeakMap<Phaser.Scene, ReturnType<typeof makeActor>[]>()

export function drawHero(
  scene: Phaser.Scene,
  brush: Brush,
  actor: Actor | Player,
  hero: number,
  tick: number,
  skin: number,
  events: GameEvent[] = [],
) {
  if (!pools.has(scene)) pools.set(scene, [])
  const actors = pools.get(scene)!
  const id = 'id' in actor ? actor.id : 0
  const alive = 'alive' in actor ? actor.alive : actor.hp > 0
  if (!tick && id === 0)
    for (const bot of actors.slice(1)) {
      for (const sprite of [bot.body, bot.shadow, bot.marker, bot.ring]) sprite.setVisible(false)
    }
  const view = (actors[id] ??= makeActor(scene, id))
  const { body, shadow, marker, ring } = view
  if (!tick) {
    view.placed = view.hit = view.dash = -100
    view.distance = 0
    body.setTexture('hero' + hero + (skin ? '-' + skin : ''), 0)
  }
  for (const event of events) {
    if ('actor' in event && event.actor === id) {
      if (event.type === 'hit') view.hit = tick
      if (event.type === 'place') view.placed = tick
    }
  }

  const x = center(actor.x)
  const y = center(actor.y)
  if ('hp' in actor) view.hit = actor.hitAt
  const { skills: s } = actor
  const casting = tick - s.castAt < 14 && !actor.dash
  const age = tick - view.hit
  const placing = tick - view.placed < 16
  const leap = placing ? Math.sin(((tick - view.placed) * Math.PI) / 16) : 0
  const running = actor.moving && !placing
  if (running) view.distance += 1 + ('speed' in actor ? (actor.speed - 1) * 0.09 : 0.08)
  const stride = Math.floor(view.distance / 8) % 2
  const phase = (view.distance * Math.PI) / 8
  const bounce = running ? Math.abs(Math.sin(phase)) : 0
  const stretch = running ? 0.04 * Math.cos(2 * phase) : 0.018 * Math.sin(tick * 0.09 + hero)
  const side = actor.dir === 'left' || actor.dir === 'right'
  let frame = 0
  if (!alive || age < 7) frame = 6
  else if (casting) frame = s.lastSkill === 'f' ? 7 : 1
  else if (placing) frame = 5
  else if (running) frame = side ? 2 + stride : actor.dir === 'up' ? 4 : 1
  const flip = running && !casting && (side ? actor.dir === 'left' : !!stride)
  const lean = actor.dash
    ? flip
      ? -15
      : 15
    : running
      ? side
        ? (flip ? -1 : 1) * (hero === 3 ? 5 : 2)
        : 3 * Math.cos(phase)
      : 0
  const tumble = alive ? 0 : Math.min(1, age / 34)
  const lift = 6 * bounce + 63 * Math.sin(tumble * Math.PI)
  const squash = stretch + leap * (hero === 1 ? 0.18 : 0.09)
  const scale = (hero === 2 ? 115 : 112) / 240
  body
    .setVisible(tumble < 1)
    .setFrame(frame)
    .setFlipX(flip)
    .setAlpha(alive && age < 14 && age % 6 < 3 ? 0.6 : 1 - tumble ** 2)
    .setScale(scale * (1 + squash), scale * (1 - squash))
    .setPosition(x, y + 30 - lift)
    .setDepth(21 + actor.y * 0.5 + (id === 0 ? 0.01 : 0))
    .setAngle(lean + tumble * 29 + (hero === 2 ? 8 * leap : 0))
  shadow
    .setVisible(tumble < 1)
    .setPosition(x, y + 26)
    .setScale(1 - 0.4 * tumble - bounce * 0.08)
  marker.setVisible(alive).setPosition(x, y - 86 + 3 * Math.sin(tick * 0.15))
  ring.setVisible(alive && id === 0).setPosition(x, y + 23)
  if (!alive) return

  const g = brush.air
  if ('slow' in actor && actor.slow) {
    for (let i = 0; i < 2; i++) {
      const cy = y - 32 + i * 14 + (tick % 10)
      g.lineStyle(5, 0x764fb4)
        .beginPath()
        .moveTo(x + 34, cy)
        .lineTo(x + 44, cy + 7)
        .lineTo(x + 54, cy)
        .strokePath()
    }
  }
  if (s.energy === energyConfig.max)
    brush.stamp('star', x + 22, y - 91, 43, 0.49 + 0.17 * Math.sin(tick * 0.17))
  if (hero === 0) {
    if (s.boost)
      for (let i = 0; i < 5; i++) {
        const a = tick * 0.09 + (i * TAU) / 5
        brush.stamp('nova', x + 39 * Math.cos(a), y + 22 + 15 * Math.sin(a), 27, 0.23)
      }
    if (actor.dash) {
      view.dash = tick
      const a = direction[actor.dir]
      const length = Math.min(112, (tick - s.castAt + 1) * 12)
      const dx = Math.cos(a),
        dy = Math.sin(a)
      const tx = x - dx * length * 0.81,
        ty = y - 27 - dy * length * 0.81
      const ripple = 6 * Math.sin(tick * 0.5)
      brush.ground
        .fillStyle(skin === 1 ? 0xe66342 : skin === 2 ? 0x97dafd : 0x4364e2)
        .beginPath()
        .moveTo(x - dy * 8, y - 24 + dx * 8)
        .lineTo(tx - dy * (12 + ripple), ty + dx * (12 + ripple))
        .lineTo(tx + dx * 13, ty + dy * 13)
        .lineTo(tx + dy * (8 - ripple), ty - dx * (8 - ripple))
        .lineTo(x + dy * 8, y - 24 - dx * 8)
        .closePath()
        .fillPath()
      for (let i = 0; i < 8; i++) {
        const px = x - (Math.cos(a) * length * i) / 7,
          py = y - 16 - (Math.sin(a) * length * i) / 7
        brush.ground
          .fillStyle(i % 2 ? 0x7768ea : 0x4ad3ff, 0.7 - i * 0.065)
          .fillCircle(px, py, 24 - i * 2)
        if (i % 2) brush.stamp('star', px, py + Math.sin(tick + i) * 13, 15, 0.46)
      }
    } else if (tick - view.dash < 11)
      brush.stamp('star', x, y - 24, 35, 1.9, (11 - tick + view.dash) / 11)
  }
  if (hero === 1 && s.shieldUntil > tick) {
    g.lineStyle(5, 0x4ffda6, 0.9).strokeCircle(x, y - 17, 53)
    for (let i = 0; i < 6; i++) {
      const a = tick * 0.08 + (i * TAU) / 6
      brush.stamp(
        'leaf',
        x + 51 * Math.cos(a),
        y - 17 + 51 * Math.sin(a),
        29,
        0.58,
        1,
        (a * 180) / Math.PI,
      )
    }
  }
  if (hero === 2)
    for (let i = 0; i < 3; i++) {
      g.fillStyle(0x183e68).fillRoundedRect(x - 45 + i * 10, y - 78, 9, 18, 3)
      if (i < s.charges) g.fillStyle(0x64fffa).fillRoundedRect(x - 43 + i * 10, y - 76, 5, 14, 2)
    }
  if (hero === 3) {
    const armored = 'armor' in actor ? actor.armor > 0 : s.shieldUntil > tick
    for (const side of [-1, 1]) {
      if (armored) {
        brush.stamp('armor', x + side * 33, y - 20 - lift, 28, 0.42, 1, side * 16)
        brush.stamp('armor', x + side * 36, y + 1 - lift, 29, 0.34, 1, side * 8)
      }
      if (!running || tick - s.passiveAt < 22)
        g.lineStyle(4, 0xffdf63, 0.9).lineBetween(x + side * 22, y + 26, x + side * 34, y + 22)
    }
  }
  const passiveAge = tick - s.passiveAt
  if ((hero === 1 || hero === 2) && passiveAge < 36)
    brush.stamp(
      hero === 1 ? 'leaf' : 'bolt',
      x + 33,
      y - 60 - passiveAge,
      44,
      0.7,
      Math.min(1, (36 - passiveAge) / 15),
    )
  const broken = (tick - s.brokenAt) / 21
  if (broken < 1)
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7,
        r = 42 + 42 * broken
      brush.stamp(
        hero === 1 ? 'leaf' : 'wood',
        x + r * Math.cos(a),
        y - 17 + r * Math.sin(a),
        33,
        0.55,
        1 - broken,
        i * 51 + broken * 155,
      )
    }
}
