import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, decode, dress, award, unlocked } from '../src/progress'
test('first clears, replays, records and purchases round-trip independently of preferences', () => {
  const p = fresh(),
    level = { reward: 120, replay: 12 }
  assert.equal(award(p, 1, 10, level), 0)
  assert.equal(dress(p, 2, 1, true), false)
  assert.equal(award(p, 0, 600, level), 120)
  assert.equal(unlocked(p), 1)
  assert.equal(dress(p, 2, 1), false)
  assert.equal(dress(p, 2, 1, true), true)
  assert.equal(p.coins, 0)
  assert.equal(dress(p, 2, 0), true)
  assert.equal(award(p, 0, 900, level), 12)
  assert.equal(p.best[0], 600)
  assert.equal(dress(p, 2, 1, true), true)
  assert.equal(p.coins, 12)
  assert.deepEqual(p.equipped, [0, 0, 1, 0])
  assert.deepEqual(decode(JSON.stringify(p)), p)
  assert.deepEqual(decode('garbage'), fresh())
  assert.deepEqual(decode('{"equipped":[1,2,3,4],"coins":-1}'), fresh())
})
