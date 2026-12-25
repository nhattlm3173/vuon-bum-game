import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createMatch,
  HZ,
  skillReason,
  unavailable,
  skills,
  gainEnergy,
  key,
  step,
  forecast,
  warningTicks,
  type Match,
} from '../src/core/index'
import { contact, detonate, move, passable } from '../src/core/rules'
import { affectZones, cast, expireZones } from '../src/core/abilities'

function arena(hero: number) {
  const m = createMatch(42, 0, [hero, (hero + 1) % 4, (hero + 2) % 4])
  for (const row of m.tiles) {
    for (let x = 0; x < row.length; x++) if (row[x] === 'crate') row[x] = 'floor'
  }
  const [a, b, c] = m.actors
  a.dir = 'right'
  return { m, a, b, c, s: a.skills }
}

function tickZones(m: Match, tick: number) {
  m.tick = tick
  expireZones(m)
  affectZones(m)
}

test('cooldowns use only simulation ticks, including during a paused frame', () => {
  for (let hero = 0; hero < 4; hero++) {
    for (const slot of ['q', 'e'] as const) {
      const { m, a, s } = arena(hero)
      assert.ok(cast(m, a, slot))
      const expected = skills[hero][slot].cooldown * HZ
      assert.equal(s.readyAt[slot], expected)
      const snapshot = JSON.stringify(m)
      // Paused UI may keep reading reasons, cooldowns and blast predictions.
      for (let i = 0; i < 120; i++) {
        assert.ok(skillReason(m, a, slot))
        forecast(m)
      }
      assert.equal(JSON.stringify(m), snapshot)
      assert.ok(unavailable(s, slot, expected - 1))
      assert.equal(unavailable(s, slot, expected), '')
    }
  }
})

test('bomb ownership credits crates and opponents once, pickup and survival fill the ultimate', () => {
  const { m, a, b, s } = arena(0)
  assert.equal(s.energy, 0)
  assert.equal(cast(m, a, 'f'), false)
  m.tiles[1][6] = 'crate'
  b.x = 8
  m.bombs.push({ x: 7, y: 1, owner: 0, range: 2, explodeAt: 0 })
  detonate(m)
  assert.equal(s.energy, 8)
  contact(m, b)
  assert.equal(s.energy, 33)
  m.items.push({ x: 1, y: 1, kind: 'range' })
  contact(m, a)
  assert.equal(s.energy, 43)
  m.tick = 15 * HZ - 1
  step(m)
  assert.equal(s.energy, 53)
  assert.ok(gainEnergy(s, 100))
  assert.equal(s.energy, 100)
  assert.equal(gainEnergy(s, 1), false)
  assert.ok(cast(m, a, 'f'))
  assert.equal(s.energy, 0)
})

test('Lumi earns speed after 2 seconds, loses it on collision or more than 0.5s idle', () => {
  const { m, a, s } = arena(0)
  for (let i = 0; i < 119; i++) step(m, { dir: 'right' })
  assert.equal(s.boost, false)
  step(m, { dir: 'right' })
  assert.equal(s.boost, true)
  const before = a.x
  step(m, { dir: 'right' })
  assert.ok(Math.abs(a.x - before - 1.06 / 15) < 1e-6)
  for (let i = 0; i < 30; i++) step(m)
  assert.equal(s.boost, true)
  step(m)
  assert.equal(s.boost, false)
  s.boost = true
  a.x = 11
  step(m, { dir: 'right' })
  assert.equal(s.boost, false)
})

test('Lumi dashes at most two tiles, stopping before solids, hazards and bombs', () => {
  for (const obstacle of ['wall', 'pit', 'crate', 'barrier', 'flame', 'bomb', 'floor'] as const) {
    const { m, a } = arena(0)
    if (obstacle === 'flame') m.flames.push({ x: 3, y: 1, until: 18, owner: 1 })
    else if (obstacle === 'bomb') m.bombs.push({ x: 3, y: 1, owner: 1, range: 2, explodeAt: 90 })
    else m.tiles[1][3] = obstacle
    step(m, { skill: 'q' })
    for (let tick = 1; tick < 15; tick++) step(m)
    assert.equal(a.x, obstacle === 'floor' ? 3 : 2)
    assert.ok(a.alive)
    assert.equal(a.dash, undefined)
  }
})

test('Lumi beacon extends visible warnings and star rain respects delay and radius', () => {
  const { m, a, b, c, s } = arena(0)
  assert.ok(warningTicks(m, a) < 48)
  assert.ok(cast(m, a, 'e'))
  assert.equal(warningTicks(m, a), 48)
  s.energy = 100
  assert.ok(!cast(m, a, 'f', { x: 7, y: 1 }))
  assert.equal(s.energy, 100)
  assert.ok(cast(m, a, 'f', { x: 6, y: 1 }))
  b.x = 8
  Object.assign(c, { x: 8.01, y: 1 })
  tickZones(m, 41)
  assert.equal(b.slow, 0)
  tickZones(m, 42)
  assert.equal(b.slow, 0.25)
  assert.equal(c.slow, 0)
  tickZones(m, 163)
  assert.equal(b.slow, 0)
  tickZones(m, 240)
  assert.ok(warningTicks(m, a) < 48)
})

test('Mộc and Bắp block one entire chain but not a second blast on the same tile', () => {
  for (const hero of [1, 3]) {
    const { m, a, s } = arena(hero)
    s.energy = 100
    assert.ok(cast(m, a, hero === 1 ? 'q' : 'f'))
    m.bombs.push(
      { x: 2, y: 1, owner: 1, range: 3, explodeAt: 1 },
      { x: 3, y: 1, owner: 2, range: 3, explodeAt: 90 },
      { x: 1, y: 3, owner: 2, range: 2, explodeAt: 6 },
    )
    for (let i = 0; i < 5; i++) step(m)
    assert.ok(a.alive)
    assert.equal(s.brokenAt, 1)
    assert.equal(s.shieldUntil, 0)
    step(m)
    assert.equal(a.alive, false)
  }
})

test('Mộc reduces the longest cooldown, roots stop at walls and the garden grants no immunity', () => {
  const { m, a, b, s } = arena(1)
  m.tiles[1][3] = 'wall'
  assert.ok(cast(m, a, 'e'))
  assert.equal(m.zones.length, 1)
  assert.equal(m.zones[0].x, 2)
  m.items.push({ x: 1, y: 1, kind: 'speed' })
  contact(m, a)
  assert.equal(s.readyAt.e, 15 * HZ)
  s.energy = 100
  const normal = warningTicks(m, a)
  cast(m, a, 'f')
  assert.ok(warningTicks(m, a) > normal)
  b.x = 2
  tickZones(m, 1)
  assert.equal(b.slow, 0.3)
  b.x = 1
  tickZones(m, 62)
  assert.equal(b.slow, 0.25)
  m.flames.push({ x: 1, y: 1, until: 65, owner: 2 })
  contact(m, a)
  assert.equal(a.alive, false)
})

test('Tia counts successful casts only and discounts the fourth active skill', () => {
  const { m, a, s } = arena(2)
  assert.ok(!cast(m, a, 'e', { x: 4, y: 1 }))
  assert.ok(!cast(m, a, 'e', a))
  assert.equal(s.charges, 0)
  for (let i = 0; i < 3; i++) {
    tickZones(m, i * 18 * HZ)
    assert.ok(cast(m, a, 'q'))
    assert.ok(!cast(m, a, 'q'))
  }
  assert.equal(s.charges, 3)
  assert.ok(cast(m, a, 'e'))
  assert.equal(s.readyAt.e - m.tick, 1008)
  assert.equal(s.charges, 1)
})

test('Tia pulse cannot cut a corner and trap only affects the first entrant', () => {
  const { m, a, b, c } = arena(2)
  b.x = 2
  Object.assign(c, { x: 2, y: 2 })
  m.tiles[2][2] = 'floor'
  m.tiles[2][1] = 'wall'
  cast(m, a, 'q')
  tickZones(m, 11)
  assert.equal(b.slow, 0)
  tickZones(m, 12)
  assert.equal(b.slow, 0.25)
  assert.equal(c.slow, 0)
  assert.ok(cast(m, a, 'e', { x: 3, y: 1 }))
  b.x = 3
  Object.assign(c, { x: 3, y: 1 })
  tickZones(m, 13)
  assert.equal(b.slow, 0.35)
  assert.equal(c.slow, 0)
  assert.ok(!m.zones.some((z) => z.skill === 'e'))
  assert.equal(m.bombs.length, 0)
})

test('Tia storm slows each enemy once even when they stay for the whole duration', () => {
  const { m, a, b, s } = arena(2)
  s.energy = 100
  b.x = 3.5
  cast(m, a, 'f')
  tickZones(m, 0)
  assert.equal(b.slow, 0.35)
  tickZones(m, 45)
  tickZones(m, 91)
  assert.equal(b.slow, 0)
})

test('Bắp ignores conveyors that move other heroes', () => {
  const m = createMatch(8, 1, [3, 0, 1])
  const belt = m.belts[0]
  const [a, b] = m.actors
  Object.assign(a, belt)
  Object.assign(b, belt)
  for (let i = 0; i < 40; i++) {
    move(m, a)
    move(m, b)
  }
  assert.equal(a.x, belt.x)
  assert.equal(b.x, belt.x + 1)
})

test('Bắp walls cannot trap players, obstruct movement and break on a single blast', () => {
  const { m, a } = arena(3)
  m.tiles[2][1] = 'crate'
  assert.ok(!cast(m, a, 'q'))
  m.tiles[2][1] = 'floor'
  const p = { x: 2, y: 1 }
  m.items.push({ ...p, kind: 'speed' })
  assert.ok(!cast(m, a, 'q'))
  m.items = []
  assert.ok(cast(m, a, 'q'))
  assert.ok(!passable(m, p))
  m.bombs.push({ x: 3, y: 1, owner: 1, range: 2, explodeAt: 180 })
  assert.ok(forecast(m).has(key(a)), 'the wall expires before the blast')
  m.bombs[0].explodeAt = 1
  assert.ok(!forecast(m).has(key(a)))
  step(m)
  assert.ok(a.alive)
  assert.ok(passable(m, p))
})

test('Bắp can build two temporary walls during fortress and shove only into a clear tile', () => {
  const { m, a, b, s } = arena(3)
  a.x = 5
  s.energy = 100
  cast(m, a, 'f')
  assert.ok(cast(m, a, 'q'))
  a.dir = 'left'
  assert.ok(cast(m, a, 'q'))
  assert.equal(m.zones.length, 2)
  tickZones(m, HZ * 3)
  assert.equal(m.zones.length, 0)
  assert.ok(!m.tiles.flat().includes('barrier'))
  b.x = 4
  assert.ok(cast(m, a, 'e'))
  assert.equal(b.x, 3)
  m.tiles[1][3] = 'crate'
  b.x = 4
  tickZones(m, HZ * 18)
  cast(m, a, 'e')
  assert.equal(b.x, 4)
  assert.ok(b.alive)
})
