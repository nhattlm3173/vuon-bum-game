import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, HZ, key, ROUND_TICKS, step, type Dir } from '../src/core/index'

test('player can break out, collect a second bomb, chain both fuses and win', () => {
  const match = createMatch(186)
  const player = match.actors[0]
  const ownBombs = () => match.bombs.filter((b) => b.owner === player.id)

  // One key held for the duration, with an optional Space press on the first tick.
  function hold(dir: Dir | null, seconds: number, plant = false) {
    for (let i = 0; i < HZ * seconds && !match.result; ++i) {
      step(match, { dir, bomb: plant && i === 0 })
    }
  }

  // Open the top lane, wait out the fire, then collect the drop.
  hold('right', 1)
  hold('left', 1, true)
  hold(null, 1.5)
  hold('right', 1)
  assert.equal(player.capacity, 2)

  // Plant while retreating and turn down the side lane to take cover.
  hold('left', 0.5, true)
  hold('left', 0.75, true)
  hold('down', 0.5)
  const pair = ownBombs()
  assert.equal(pair.length, 2)
  const [first, second] = pair
  assert.ok(first.explodeAt < second.explodeAt)
  while (match.tick < first.explodeAt && !match.result) step(match)
  const blasts = match.events.filter((e) => e.type === 'explode').map(key)
  assert.ok(
    pair.every((b) => blasts.includes(key(b))),
    'both bombs explode on the earlier fuse',
  )
  assert.equal(ownBombs().length, 0)
  assert.ok(player.alive)

  // Sprint across the cleared lane and cut off the exit at the far corner.
  while (match.tick < 7 * HZ && !match.result) step(match)
  hold('up', 1)
  hold('right', 2.5)
  hold(null, ROUND_TICKS / HZ, true)
  assert.deepEqual(match.result, { reason: 'last', winner: player.id })
})
