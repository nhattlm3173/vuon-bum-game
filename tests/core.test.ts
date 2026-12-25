import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blast,
  COLS,
  createMatch,
  dirs,
  FIRE_TICKS,
  forecast,
  FUSE,
  key,
  maps,
  neighbor,
  ROUND_TICKS,
  ROWS,
  step,
  type Bomb,
  type Match,
} from '../src/core/index'
import { botInput } from '../src/core/bots'
import { contact, detonate, move, place } from '../src/core/rules'

function openGarden() {
  const m = createMatch(20)
  for (const row of m.tiles) {
    for (let x = 0; x < row.length; x++) if (row[x] === 'crate') row[x] = 'floor'
  }
  return m
}

function bomb(x: number, y: number, explodeAt: number, range = 2): Bomb {
  return { x, y, explodeAt, range, owner: 0 }
}

test('three equal starters have two independent escape lanes on varied 13×11 boards', () => {
  const layouts = new Set()
  for (let seed = 0; seed < 100; seed++) {
    const { tiles, actors } = createMatch(seed)
    assert.equal(tiles.length, 11)
    assert.ok(tiles.every((row) => row.length === 13))
    assert.equal(actors.length, 3)
    assert.equal(new Set(actors.map(key)).size, 3)
    for (const a of actors) {
      assert.deepEqual([a.capacity, a.range, a.speed], [1, 2, 1])
      for (let d = 0; d <= 3; d++) {
        assert.equal(tiles[a.y][a.x + (a.x === 1 ? d : -d)], 'floor')
        assert.equal(tiles[a.y + (a.y === 1 ? d : -d)][a.x], 'floor')
      }
    }
    layouts.add(JSON.stringify(tiles))
  }
  assert.ok(layouts.size > 95)
})

test('six different maps have connected permanent lanes and two exits per spawn', () => {
  const layouts = new Set()
  assert.equal(maps.length, 6)
  for (let map = 0; map < maps.length; map++) {
    for (let seed = 0; seed < 20; seed++) {
      const { tiles, actors, belts, bridges } = createMatch(seed, map)
      assert.equal(tiles.length, ROWS)
      assert.ok(tiles.every((row) => row.length === COLS))
      layouts.add(JSON.stringify(tiles.map((row) => row.map((t) => (t === 'crate' ? 'floor' : t)))))
      for (const a of actors) {
        for (let d = 0; d <= 3; d++) {
          assert.equal(tiles[a.y][a.x + (a.x === 1 ? d : -d)], 'floor')
          assert.equal(tiles[a.y + (a.y === 1 ? d : -d)][a.x], 'floor')
        }
      }
      const queue = [{ x: 1, y: 1 }]
      const seen = new Set([key(queue[0])])
      const accessible = (t: string) => t === 'floor' || t === 'crate'
      for (const p of queue) {
        for (const dir of dirs) {
          const next = neighbor(p, dir)
          if (seen.has(key(next)) || !accessible(tiles[next.y][next.x])) continue
          seen.add(key(next))
          queue.push(next)
        }
      }
      assert.equal(seen.size, tiles.flat().filter(accessible).length, maps[map].name)
      if (map === 1) assert.ok(belts.length > 0)
      if (map === 2) assert.ok(bridges.length && tiles.flat().includes('pit'))
      for (const p of [...bridges, ...belts]) assert.equal(tiles[p.y][p.x], 'floor')
    }
  }
  assert.equal(layouts.size, 6)
})

test('a bomb blocks re-entry once its owner leaves, and capacity limits concurrent placements', () => {
  const m = openGarden()
  const a = m.actors[0]
  place(m, a)
  for (let i = 0; i < 15; i++) move(m, a, 'right')
  assert.deepEqual([a.x, a.y], [2, 1])
  place(m, a)
  assert.equal(m.bombs.length, 1)
  for (let i = 0; i < 20; i++) move(m, a, 'left')
  assert.equal(a.x, 2)
  move(m, a, 'down')
  assert.equal(a.y, 1, 'fixed pillar')
  a.capacity++
  place(m, a)
  assert.equal(m.bombs.length, 2)
  for (let i = 0; i < 12; i++) move(m, a, 'right')
  for (let i = 0; i < 18; i++) move(m, a, 'down')
  assert.deepEqual([a.x, a.y], [3, 2], 'turn steers onto centerline')
})

test('the two-second fuse, flame lifetime and knockout use simulation ticks', () => {
  const m = createMatch(4)
  step(m, { bomb: true })
  assert.equal(m.bombs[0].explodeAt, 121)
  assert.equal(m.events[0].type, 'place')
  for (let i = 0; i < FUSE - 1; i++) step(m)
  assert.ok(m.actors[0].alive)
  step(m)
  assert.equal(m.actors[0].alive, false)
  assert.ok(m.events.some((e) => e.type === 'hit' && e.actor === 0))
  assert.equal(m.result, null, 'the two bots continue')
  for (let i = 0; i < FIRE_TICKS - 1; i++) step(m)
  assert.ok(m.flames.some((f) => key(f) === key(m.actors[0])))
  step(m)
  assert.ok(!m.flames.some((f) => key(f) === key(m.actors[0])))
})

test('blast reaches in four directions, stops before walls and on crates', () => {
  const m = openGarden()
  m.tiles[3][4] = 'crate'
  assert.deepEqual(blast(m, bomb(3, 3, 0)), [
    { x: 3, y: 3 },
    { x: 3, y: 2 },
    { x: 3, y: 1 },
    { x: 4, y: 3 },
    { x: 3, y: 4 },
    { x: 3, y: 5 },
    { x: 2, y: 3 },
    { x: 1, y: 3 },
  ])
  assert.ok(blast(m, bomb(2, 1, 0)).every((p) => p.y === 1))
})

test('a chain resolves immediately, sharing crate occlusion across the whole wave', () => {
  const m = openGarden()
  m.tiles[1][6] = 'crate'
  m.bombs.push(bomb(1, 1, 0), bomb(3, 1, 10, 5), bomb(5, 1, 30), bomb(7, 1, 50))
  const warning = forecast(m)
  assert.equal(warning.get(key({ x: 5, y: 1 })), 0)
  assert.equal(warning.get(key({ x: 7, y: 1 })), 50)
  assert.equal(m.tiles[1][6], 'crate', 'the forecast is read-only')
  detonate(m)
  assert.equal(m.events.filter((e) => e.type === 'explode').length, 3)
  assert.equal(m.events.filter((e) => e.type === 'break').length, 1)
  assert.equal(m.tiles[1][6], 'floor')
  assert.equal(m.bombs.length, 1)
  assert.ok(!m.flames.some((f) => f.x === 7))
  assert.equal(new Set(m.flames.map(key)).size, m.flames.length)
})

test('forecast allows later waves through previously broken crates', () => {
  const m = openGarden()
  m.tiles[3][3] = 'crate'
  m.bombs.push(bomb(1, 3, 5), bomb(3, 1, 35, 4))
  assert.equal(forecast(m).get(key({ x: 3, y: 5 })), 35)
})

test('crate drops survive their flame and upgrade all three stats within caps', () => {
  const m = openGarden()
  const a = m.actors[0]
  for (const [roll, kind] of [
    [0, 'bomb'],
    [0.4, 'range'],
    [0.9, 'speed'],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      m.tiles[1][3] = 'crate'
      m.bombs.push(bomb(5, 1, 0))
      let calls = 0
      m.random = () => (calls++ ? roll : 0)
      detonate(m)
      assert.equal(m.items[0].kind, kind)
      m.flames = []
      a.x = 3
      contact(m, a)
      if (i === 0) assert.ok(m.events.some((e) => e.type === 'pickup' && e.kind === kind))
      m.items = []
    }
  }
  assert.deepEqual([a.capacity, a.range, a.speed], [4, 6, 4])
})

test('last survivor, simultaneous elimination and timeout freeze each match', () => {
  const m = createMatch(1)
  m.bombs = m.actors.slice(1).map((a) => bomb(a.x, a.y, 1))
  step(m)
  assert.deepEqual(m.result, { reason: 'last', winner: 0 })
  step(m, { bomb: true })
  assert.equal(m.tick, 1)
  const tie = createMatch(1)
  tie.bombs = tie.actors.map((a) => bomb(a.x, a.y, 1))
  step(tie)
  assert.deepEqual(tie.result, { reason: 'draw', winner: null })
  const timeout = createMatch(1)
  timeout.tick = ROUND_TICKS - 1
  step(timeout)
  assert.deepEqual(timeout.result, { reason: 'timeout', winner: null })
  assert.equal(timeout.tick, 10800)
})

test('bots decline a trapped placement, then use an available exit', () => {
  const m = openGarden()
  const a = m.actors[1]
  m.tiles[1][COLS - 3] = m.tiles[3][COLS - 2] = 'crate'
  assert.equal(botInput(m, a).bomb, undefined)
  m.tiles[3][COLS - 2] = 'floor'
  assert.deepEqual(botInput(m, a), { bomb: true, dir: 'down' })
})

function simulate(m: Match) {
  const stats = { breaks: 0, pickups: 0, placements: [0, 0, 0] }
  while (!m.result && m.tick < ROUND_TICKS) {
    step(m)
    for (const a of m.actors) {
      assert.ok(a.x >= 1 && a.x <= COLS - 2 && a.y >= 1 && a.y <= ROWS - 2)
      assert.equal(m.tiles[Math.round(a.y)][Math.round(a.x)], 'floor')
    }
    for (const e of m.events) {
      if (e.type === 'break') stats.breaks++
      if (e.type === 'pickup') stats.pickups++
      if (e.type === 'place') stats.placements[e.actor]++
    }
  }
  return { ...stats, result: m.result, tick: m.tick }
}

test('independent bots traverse the garden, break crates, take items and resolve a seeded match', () => {
  const first = simulate(createMatch(3))
  assert.ok(first.breaks > 0 && first.pickups > 0)
  assert.ok(first.placements[1] && first.placements[2])
  assert.equal(first.result?.reason, 'last')
  assert.ok(first.result?.winner)
  assert.deepEqual(simulate(createMatch(3)), first)
})
