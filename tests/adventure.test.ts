import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createRun,
  levels,
  stepRun,
  skillReason,
  weapons,
  type Run,
  type RunInput,
} from '../src/adventure'
import { HZ, cell } from '../src/core/model'
import { damage, hurt, nextCell, slow, visible } from '../src/adventure/world'
import { equip, launch } from '../src/adventure/weapons'
import { drive } from './adventure-driver'

function advance(r: Run, frames: number, input: RunInput = {}) {
  for (let i = 0; i < frames; ++i) stepRun(r, input)
}

// An open lane with a stationary target. The full-stage replays below do not
// edit state and use the normal stage geometry, pickups, opponents and timers.
function lane(hero = 0, weapon = 0) {
  const r = createRun(0, hero)
  r.items = []
  r.enemies = r.enemies.slice(0, 1)
  Object.assign(r.enemies[0], { x: 5, y: 5, hp: 500, maxHp: 500, stunUntil: 10000 })
  r.aim = { x: 8, y: 5 }
  if (weapon) {
    r.weapons[1] = equip(weapon)
    r.slot = 2
  }
  return r
}

test('all nine distinct boards have reachable switches, loot, targets and exits', () => {
  assert.equal(levels.length, 9)
  const layouts = new Set<string>()
  for (const [index, stage] of levels.entries()) {
    const r = createRun(index, 0)
    assert.equal(r.tiles.length, 11)
    assert.ok(r.tiles.every((row) => row.length === 13))
    layouts.add(JSON.stringify(r.tiles))
    assert.equal(stage.next, index < 8 ? index + 1 : null)
    assert.ok(stage.reward > stage.replay && stage.replay > 0)
    for (const pad of r.switches) assert.ok(nextCell(r, r.player, pad))
    r.doors = []
    for (const point of [r.exit, ...r.items, ...r.enemies]) {
      assert.ok(nextCell(r, r.player, point), 'unreachable point in ' + stage.name)
    }
  }
  assert.equal(layouts.size, 9)
})

test('keyboard and pointer replay clears all stages, firing every weapon and facing each boss phase', () => {
  const used = new Set<number>()
  const phases = new Set<number>()
  for (let level = 0; level < levels.length; level++) {
    const r = createRun(level, level % 4)
    assert.equal(r.player.hp, 100)
    assert.equal(r.player.skills.energy, 0)
    assert.equal(r.weapons[1], null)
    const moves = new Set<string>()
    while (!r.result && r.tick < 90 * HZ) {
      stepRun(r, drive(r))
      const boss = r.enemies.find((e) => e.boss)
      if (boss?.attack) moves.add(boss.attack.kind)
      if (boss?.kind === 7) phases.add(boss.phase)
      if (r.player.fireAt === r.tick) used.add(r.weapons[r.slot - 1]!.id)
      const { x, y } = cell(r.player)
      assert.equal(r.tiles[y][x], 'floor')
    }
    assert.equal(r.result, 'win', levels[level].name)
    assert.equal(r.enemies.length + r.switches.length + r.doors.length, 0)
    if (level === 2 || level === 5) assert.ok(moves.size >= 2)
    const end = structuredClone(r)
    stepRun(r, { primary: true, dir: 'left' })
    assert.deepEqual(r, end)
  }
  assert.equal(used.size, weapons.length)
  assert.deepEqual([...phases], [1, 2, 3])
})

test('pausing freezes shots, enemies, cooldowns, reloads and the simulation clock', () => {
  const r = lane(1, 1)
  stepRun(r, { primary: true, skill: 'q' })
  stepRun(r, { reload: true })
  assert.ok(r.shots.length && r.weapons[1]!.reloadAt > r.tick)
  const before = structuredClone(r)
  advance(r, HZ * 3, { paused: true, dir: 'up', skill: 'e', slot: 1 })
  assert.deepEqual(r, before)
  stepRun(r, { slot: 1 })
  const g = r.weapons[1]!
  assert.equal(g.reloadAt, 0)
  assert.equal(g.ammo, 34)
  stepRun(r, { slot: 2, reload: true })
  advance(r, 83)
  assert.equal(g.ammo, 34)
  stepRun(r)
  assert.deepEqual([g.ammo, g.reserve], [36, 142])
})

test('mobile enemies clear narrow corners and reach a stationary player on the cloud paths', () => {
  const r = createRun(7, 0)
  // Keep the target alive long enough for the slowest enemy to cross the field.
  r.player.hp = 1000
  const waiting = new Set(r.enemies.filter((e) => e.kind !== 1).map((e) => e.id))
  for (let i = 0; i < HZ * 20 && waiting.size; ++i) {
    stepRun(r)
    for (const e of r.enemies) {
      if (e.attack) waiting.delete(e.id)
      const { x, y } = cell(e)
      assert.equal(r.tiles[y][x], 'floor')
    }
  }
  assert.equal(waiting.size, 0)
})

test('the shield bug blocks frontal shots but takes damage from behind', () => {
  const r = lane()
  const target = r.enemies[0]
  Object.assign(target, { kind: 2, angle: Math.PI, stunUntil: 0 })
  damage(r, target, 20, { x: 4, y: 5 })
  assert.equal(target.hp, 500)
  damage(r, target, 20, { x: 6, y: 5 })
  assert.equal(target.hp, 480)
})

test('G opens a chest, previews both names and requires confirmation before swapping', () => {
  const r = createRun(0, 0)
  stepRun(r, { interact: true })
  const old = r.weapons[1]!
  assert.equal(old.id, 1)
  Object.assign(r.player, cell(r.items.find((i) => i.kind === 'chest')!))
  stepRun(r, { interact: true })
  stepRun(r, { interact: true })
  assert.equal(r.weapons[1], old)
  assert.match(r.prompt, /Song Tia.*Pháo Tán Xạ/)
  stepRun(r, { interact: true })
  assert.equal(r.weapons[1]?.id, 2)
  assert.ok(r.items.some((i) => i.stored === old))
  assert.equal(r.weapons[0].id, 0)
})

test('shots, arrows, blasts and a returning disc obey walls', () => {
  for (const id of [0, 1, 2, 3, 4, 6, 7]) {
    const r = lane(0, id)
    r.tiles[5][3] = 'wall'
    r.enemies[0].x = 3.8
    assert.equal(visible(r, r.player, r.enemies[0]), false)
    advance(r, HZ, { primary: true })
    advance(r, HZ * 2)
    assert.equal(r.enemies[0].hp, 500, weapons[id].name)
    assert.equal(r.shots.length, 0)
  }
})

test('primary and charged stars, burst rounds, bow penetration and finite ammunition', () => {
  const r = lane()
  advance(r, 47, { secondary: true })
  assert.equal(r.shots.length, 0)
  stepRun(r, { secondary: true })
  assert.equal(r.shots[0].damage, 35)
  advance(r, HZ, { secondary: true })
  assert.equal(r.enemies[0].hp, 465)
  const pair = lane(0, 1)
  advance(pair, 31, { secondary: true })
  assert.equal(pair.weapons[1]!.ammo, 24)
  advance(pair, HZ)
  assert.equal(pair.enemies[0].hp, 500 - 6 * 9)
  const bow = lane(0, 3)
  bow.enemies.push({ ...bow.enemies[0], id: 1, x: 6 }, { ...bow.enemies[0], id: 2, x: 7 })
  bow.weapons[1]!.ammo = 1
  advance(bow, HZ * 3, { primary: true })
  assert.deepEqual(
    bow.enemies.map((e) => e.hp),
    [445, 445, 500],
  )
  assert.equal(bow.weapons[1]!.ammo, 0)
})

test('bubble splash, foam trap, orbit and disc return deal distinct damage', () => {
  const bubble = lane(0, 4)
  bubble.aim = { x: 5, y: 5 }
  stepRun(bubble, { primary: true })
  advance(bubble, 90)
  assert.equal(bubble.enemies[0].hp, 435)
  stepRun(bubble, { secondary: true })
  assert.equal(bubble.enemies[0].hp, 410)
  const disc = lane(0, 7)
  stepRun(disc, { primary: true })
  advance(disc, 90)
  assert.equal(disc.enemies[0].hp, 448)
  disc.enemies[0].x = 2.5
  stepRun(disc, { secondary: true })
  advance(disc, HZ)
  assert.equal(disc.enemies[0].hp, 424)
})

test('short-range knockback, interrupted charge, frost and a core refill', () => {
  const fan = lane(0, 2)
  fan.enemies[0].x = 2
  stepRun(fan, { secondary: true })
  advance(fan, HZ)
  assert.ok(fan.enemies[0].x > 2 && fan.enemies[0].x <= 2.51)
  const glove = lane(0, 5)
  glove.enemies[0].x = 2
  advance(glove, 40, { secondary: true })
  hurt(glove, 1, glove.enemies[0])
  assert.equal(glove.weapons[1]!.charge, 0)
  advance(glove, 42, { secondary: true })
  assert.equal(glove.enemies[0].hp, 435)
  const ice = lane(0, 6)
  ice.aim = { x: 5, y: 5 }
  ice.weapons[1]!.ammo = 15
  stepRun(ice, { secondary: true })
  assert.equal(ice.enemies[0].slows[0].power, 0.3)
  assert.equal(ice.weapons[1]!.ammo, 0)
  ice.items.push({ x: 1, y: 5, kind: 'core', weapon: -1 })
  stepRun(ice, { interact: true })
  assert.equal(ice.weapons[1]!.ammo, 30)
})

test('energy awards only actual damage, credits each rank once and caps at 100', () => {
  for (const [rank, points] of [
    ['normal', 8],
    ['elite', 18],
    ['boss', 30],
  ] as const) {
    const r = lane()
    const e = r.enemies[0]
    Object.assign(e, { hp: 101, elite: rank === 'elite', boss: rank === 'boss' })
    damage(r, e, 99)
    assert.equal(r.player.skills.energy, 0)
    damage(r, e, 800)
    damage(r, e, 800)
    assert.equal(r.player.skills.energy, 12 + points)
    damage(r, { ...e, hp: 1000 }, 1000)
    assert.equal(r.player.skills.energy, 100)
  }
})

test('Lumi crosses each enemy once, stops before a wall, lures three and telegraphs rain', () => {
  const r = lane()
  r.enemies[0].x = 2
  r.tiles[5][3] = 'wall'
  stepRun(r, { skill: 'q', dir: 'right' })
  advance(r, 14)
  assert.ok(r.player.x <= 2.01)
  assert.equal(r.enemies[0].hp, 482)
  for (let id = 1; id < 5; id++) r.enemies.push({ ...r.enemies[0], id, boss: id === 4 })
  stepRun(r, { skill: 'e' })
  assert.equal(r.enemies.filter((e) => e.luredUntil > 0).length, 3)
  r.player.skills.energy = 100
  assert.ok(skillReason(r, 'f'))
  stepRun(r, { skill: 'f', aim: { x: 2, y: 5 } })
  advance(r, 41)
  assert.equal(r.enemies[0].hp, 482)
  advance(r, 90)
  assert.equal(r.enemies[0].hp, 392)
  assert.equal(r.enemies[4].hp, 428)
})

test('Mộc absorbs one hit, gains extra potion healing, roots once and heals without exceeding 100', () => {
  const r = lane(1)
  stepRun(r, { skill: 'q' })
  hurt(r, 20, r.enemies[0])
  hurt(r, 55, r.enemies[0])
  assert.equal(r.player.hp, 45)
  r.items.push({ x: 1, y: 5, kind: 'health', weapon: -1 })
  stepRun(r, { interact: true })
  assert.equal(r.player.hp, 79.5)
  r.enemies[0].x = 2
  stepRun(r, { skill: 'e' })
  assert.equal(r.enemies[0].rootUntil, r.tick + HZ)
  r.player.skills.energy = 100
  stepRun(r, { skill: 'f' })
  advance(r, HZ * 4)
  assert.equal(r.player.hp, 100)
  assert.equal(r.enemies[0].hp, 480)
})

test('Tia waits 0.2s before pulse, cannot hit through walls, triggers trap once and respects boss resistance', () => {
  const r = lane(2)
  const e = r.enemies[0]
  e.x = 2
  stepRun(r, { skill: 'q' })
  advance(r, 11)
  assert.equal(e.hp, 500)
  stepRun(r)
  assert.equal(e.hp, 474)
  assert.equal(e.stunUntil, r.tick + 48)
  stepRun(r, { skill: 'e', aim: { x: 3, y: 5 } })
  e.x = 3
  advance(r, HZ)
  assert.equal(e.hp, 439)
  e.boss = true
  r.player.skills.energy = 100
  stepRun(r, { skill: 'f' })
  advance(r, HZ * 3)
  assert.equal(e.hp, 385)
  const blocked = lane(2)
  blocked.player.x = 1.4
  blocked.enemies[0].x = 2.6
  blocked.tiles[5][2] = 'wall'
  stepRun(blocked, { skill: 'q' })
  advance(blocked, 12)
  assert.equal(blocked.enemies[0].hp, 500)
})

test('Bắp defends two lanes under armor, walls absorb fire, strongest slow wins', () => {
  const r = lane(3)
  r.player.skills.energy = 100
  stepRun(r, { skill: 'f' })
  stepRun(r, { skill: 'q' })
  stepRun(r, { skill: 'q', aim: { x: 1, y: 4 } })
  assert.equal(r.walls.length, 2)
  launch(r, r.enemies[0], Math.PI, -1, false, 60, 10, 6)
  advance(r, HZ)
  assert.equal(r.walls.length, 1)
  assert.equal(r.player.armor, 80)
  hurt(r, 90, r.enemies[0])
  assert.equal(r.player.hp, 90)
  const e = r.enemies[0]
  e.stunUntil = 0
  e.nextAt = 2000
  slow(e, 0.15, r.tick + 61)
  slow(e, 0.3, r.tick + 31)
  const x = e.x
  advance(r, 30)
  assert.ok(Math.abs(x - e.x - (1.8 * 0.7) / 2) < 1e-5)
  advance(r, 30)
  assert.ok(Math.abs(x - e.x - (1.8 * (0.7 + 0.85)) / 2) < 1e-5)
})
