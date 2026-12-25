import { type Enemy, type Run, type Shot, weapons } from '../adventure'
import { angle, endpoint } from '../adventure/world'
import { Brush, CELL, center, TAU } from './brush'
import { barrier, drawZone } from './magic'

const paints = [0xffbc34, 0x07c9eb, 0xff7347, 0x9f71ef, 0x21bdec, 0x4889ef, 0x75cfff, 0xfdb625]

function objects(b: Brush, r: Run) {
  const { tick } = r
  const x = center(r.exit.x),
    y = center(r.exit.y)
  if (r.open) {
    b.stamp('exit', x, y, 6)
    b.stamp('star', x + 24, y - 27, 7, 0.62 + 0.25 * Math.sin(tick * 0.15))
    b.ground.lineStyle(5, 0x64fff1, 0.8).strokeCircle(x, y, 52 + Math.sin(tick * 0.13) * 6)
  } else {
    b.stamp('arch', x, y, 6)
    b.stamp('lock', x, y + 10, 7, 0.7)
  }
  for (const p of r.switches) {
    b.stamp('switch', center(p.x), center(p.y), 6)
    b.stamp('arrows', center(p.x), center(p.y) - 35 + 5 * Math.sin(tick * 0.17), 7, 0.56, 1, 90)
  }
  for (const door of r.doors) b.stamp('door', center(door.x), center(door.y), 6)
  for (const wall of r.walls) barrier(b, wall, wall.until, tick, wall.hp)
  for (const block of r.blocks) {
    b.stamp('shuttle', center(block.x), center(block.y), 7)
    if (!block.moving)
      b.stamp(
        'arrows',
        center(block.to.x),
        center(block.to.y),
        4,
        0.72,
        0.82 + 0.16 * Math.cos(tick * 0.17),
        block.to.x > block.x ? 0 : 180,
      )
  }
  for (const item of r.items) {
    const x = center(item.x),
      y = center(item.y)
    const bounce = Math.sin(tick * 0.085 + x) * 4
    b.stamp('shadow', x, y + 27, 4, 0.8)
    if (item.kind === 'weapon') {
      b.ground.fillStyle(0x324976, 0.68).fillCircle(x, y, 42)
      b.ground.lineStyle(4, 0xffde74).strokeCircle(x, y, 42)
      b.sprite('weapons', item.weapon, x, y + bounce, 6).setScale(0.31)
    } else b.stamp(item.kind, x, y + bounce, 6)
    b.stamp('star', x + 26, y - 26, 7, 0.44 + 0.21 * Math.sin(tick * 0.12 + x))
  }
}

function telegraph(b: Brush, r: Run, e: Enemy) {
  const a = e.attack!
  const x = center(e.x),
    y = center(e.y)
  const px = center(a.target.x),
    py = center(a.target.y)
  const radius = a.radius * CELL
  const wave = 0.5 + 0.5 * Math.cos((a.at - r.tick) * 0.29)
  const g = b.warning
  if (a.kind === 'line') {
    g.lineStyle(radius * 2, 0xff2446, 0.2).lineBetween(x, y, px, py)
    g.lineStyle(8, 0xb01949, 0.87).lineBetween(x, y, px, py)
    g.lineStyle(3, 0xfff0a6).lineBetween(x, y, px, py)
    g.lineStyle(4, 0xff3c45).strokeCircle(px, py, 11)
    return
  }
  g.fillStyle(0xff2342, 0.13 + wave * 0.13).fillCircle(px, py, radius)
  g.lineStyle(8, 0xbf2441, 0.95).strokeCircle(px, py, radius)
  g.lineStyle(3, 0xfff2bc).strokeCircle(px, py, radius - 2)
  if (a.kind === 'burst') {
    const count = e.phase === 3 ? 12 : 8
    for (let i = 0; i < count; i++) {
      const dir = e.angle + (i * TAU) / count
      const p = endpoint(r, e, dir, 3.5, true)
      g.lineStyle(5, 0xf8445e, 0.65).lineBetween(x, y, center(p.x), center(p.y))
    }
  } else if (a.kind === 'jump') {
    g.lineStyle(4, 0xf43546)
      .lineBetween(px - 24, py - 24, px + 24, py + 24)
      .lineBetween(px - 24, py + 24, px + 24, py - 24)
  } else if (a.kind === 'blast') {
    b.air.fillStyle(0xff5a22, 0.2 + wave * 0.35).fillCircle(x, y, 44)
    b.stamp('spark', x + 14, y - 48, 34, 0.82 + 0.4 * wave)
  }
}

function enemy(b: Brush, r: Run, e: Enemy) {
  const { tick } = r
  const x = center(e.x),
    y = center(e.y)
  const stunned = e.stunUntil > tick
  const size = e.boss ? 143 : e.elite ? 106 : 84
  const phase = e.id + tick * 0.23
  const jump =
    e.attack?.kind === 'jump' && tick - e.jumpAt < 24
      ? Math.sin(((tick - e.jumpAt) * Math.PI) / 24) * 77
      : 0
  const bob = e.kind === 1 || stunned ? 0 : Math.sin(phase) * 3
  const cy = y - size * 0.12 - jump - bob
  const scale = size / 240
  const hit = tick - e.hitAt < 8
  const d = 21 + e.y * 0.5
  if (e.attack) telegraph(b, r, e)
  b.stamp('shadow', x, y + size * 0.32, 19, (size / 85) * (1 - jump / 170))
  const recoil = hit ? 0.09 : e.attack?.kind === 'jump' && jump === 0 ? 0.11 : 0
  b.sprite('enemies', e.kind, x, cy, d)
    .setFlipX(Math.cos(e.angle) > 0)
    .setScale(scale * (1 + recoil), scale * (1 - recoil))
    .setAngle(stunned ? -9 : bob)
    .setAlpha(hit ? 0.66 : 1)
  if (e.kind === 2 && !stunned && !e.attack) {
    b.air
      .lineStyle(9, 0x974a27)
      .beginPath()
      .arc(x, y, 47, e.angle - 0.86, e.angle + 0.86)
      .strokePath()
    b.air
      .lineStyle(5, 0xffe359)
      .beginPath()
      .arc(x, y, 47, e.angle - 0.86, e.angle + 0.86)
      .strokePath()
  }
  if (e.slowUntil > tick) b.stamp('shard', x - 29, cy + 19, 29, 0.46)
  if (e.rootUntil > tick) b.stamp('roots', x, cy + 25, 29, 0.79)
  if (e.luredUntil > tick) b.stamp('nova', x - 32, cy - 26, 30, 0.48)
  if (stunned)
    for (let i = 0; i < 3; i++) {
      const a = tick * 0.16 + (i * TAU) / 3
      b.stamp('nova', x + 30 * Math.cos(a), cy - 32 + Math.sin(a) * 8, 30, 0.32)
    }
  const width = e.boss ? 138 : e.elite ? 90 : 66
  const by = Math.max(8, cy - size * 0.55 - 10)
  const g = b.hud
  g.fillStyle(0x20213f).fillRoundedRect(x - width / 2 - 3, by - 3, width + 6, 15, 6)
  g.fillStyle(e.boss ? 0xff4074 : e.elite ? 0xffb134 : 0xff6554).fillRoundedRect(
    x - width / 2,
    by,
    Math.max(2, (width * e.hp) / e.maxHp),
    9,
    4,
  )
  if (e.kind === 7)
    for (const i of [-1, 1]) g.fillStyle(0xfff7ce).fillRect(x + (i * width) / 6 - 1, by, 2, 9)
  if (e.elite || e.boss) b.stamp('nova', x - width / 2 - 6, by + 3, 43, 0.36)
}

function heldWeapon(b: Brush, r: Run, showAim: boolean) {
  const { player: p, tick, aim } = r
  const gun = r.weapons[r.slot - 1]!
  const { id, charge } = gun
  const cfg = weapons[id]
  const x = center(p.x),
    y = center(p.y)
  const dir = angle(p, aim)
  const dx = Math.cos(dir),
    dy = Math.sin(dir)
  const kick = Math.max(0, 1 - (tick - p.fireAt) / 8)
  const extension = 40 + (id === 5 ? 17 : -8) * kick - charge * 5
  // Keep the weapon at the hand, behind the face when aiming north.
  const wx = x + dx * extension + (Math.abs(dx) < 0.32 ? 20 : 0),
    wy = y + dy * extension + 2
  if (id !== 7 || !r.shots.some((s) => s.weapon === 7)) {
    b.sprite('weapons', id, wx, wy, dy < -0.65 ? 20.5 : 27)
      .setScale(id === 3 ? 0.25 : 0.23)
      .setFlipY(dx < 0)
      .setRotation(
        dir +
          (id === 6 ? (dx < 0 ? -0.58 : 0.58) : 0) +
          (gun.reloadAt ? Math.sin(tick * 0.3) * 0.28 : 0),
      )
  }
  if (kick && id !== 7) b.stamp('spark', wx + dx * 25, wy + dy * 25, 34, 0.7 * kick, kick, tick * 16)
  if (charge) {
    b.stamp('star', wx + dx * 22, wy + dy * 22, 34, 0.25 + charge * 0.8)
    if (id === 3)
      b.stamp('arrow', wx - dx * charge * 15, wy - dy * charge * 15, 28, 0.6, 1, (dir * 180) / Math.PI)
  }
  if (gun.reloadAt || charge) {
    const t = gun.reloadAt ? 1 - (gun.reloadAt - tick) / (cfg.reload * 60) : charge
    b.hud.fillStyle(0x192a4a).fillRoundedRect(x - 34, y + 37, 68, 11, 5)
    b.hud.fillStyle(0x52ffdd).fillRoundedRect(x - 31, y + 40, 62 * t, 5, 2)
  }
  if (id === 5 || id === 2 || charge) {
    const spread = id === 5 ? Math.PI / 4 : id === 2 ? 0.325 : 0
    for (const a of spread ? [dir - spread, dir + spread] : [dir]) {
      const end = endpoint(r, p, a, cfg.range, true)
      b.warning.lineStyle(3, 0x1d667c, 0.6).lineBetween(x, y, center(end.x), center(end.y))
    }
  }
  if (!showAim) return
  const tx = center(aim.x),
    ty = center(aim.y)
  for (const [width, color] of [
    [7, 0x163250],
    [3, 0xf0ffff],
  ]) {
    const g = b.hud.lineStyle(width, color, 0.94)
    g.strokeCircle(tx, ty, 15)
    for (const side of [-1, 1]) {
      g.lineBetween(tx + side * 11, ty, tx + side * 21, ty)
      g.lineBetween(tx, ty + side * 11, tx, ty + side * 21)
    }
  }
}

function projectile(b: Brush, s: Shot, tick: number) {
  const id = s.weapon,
    radius = s.radius * CELL
  const x = center(s.x),
    y = center(s.y),
    a = s.angle
  const color = id < 0 ? 0xff3152 : paints[id]
  const g = b.air
  const tail = Math.min(41, s.distance * CELL)
  if (id !== 7)
    g.lineStyle(radius * 1.3, color, 0.45).lineBetween(
      x,
      y,
      x - Math.cos(a) * tail,
      y - Math.sin(a) * tail,
    )
  if (id === 7)
    b.sprite('weapons', 7, x, y, 36)
      .setScale(0.19)
      .setRotation(tick * 0.32)
  else if (id === 0) b.stamp('nova', x, y, 36, s.secondary ? 0.86 : 0.45, 1, tick * 15)
  else if (id === 3) b.stamp('arrow', x, y, 36, 0.85, 1, (a * 180) / Math.PI)
  else if (id === 4) b.stamp('bubble', x, y, 36, 0.7)
  else if (id === 6) b.stamp('shard', x, y, 36, 0.52, 1, (a * 180) / Math.PI + 90)
  else {
    g.fillStyle(id < 0 ? 0x811844 : 0x234461).fillCircle(x, y, radius + 3)
    g.fillStyle(color).fillCircle(x, y, radius)
    g.fillStyle(0xfffbd4).fillCircle(x - 2, y - 2, radius * 0.48)
  }
}

export function drawAdventure(b: Brush, run: Run, showAim: boolean) {
  objects(b, run)
  for (const z of run.zones) drawZone(b, z, run.tick)
  for (const e of run.enemies) enemy(b, run, e)
  heldWeapon(b, run, showAim)
  for (const s of run.shots) projectile(b, s, run.tick)
}
