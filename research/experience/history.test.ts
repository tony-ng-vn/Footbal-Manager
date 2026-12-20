import assert from 'node:assert/strict'
import test from 'node:test'
import { passInput } from '../../src/pass-model.ts'
import { passStart } from '../../src/pass-scenarios.ts'
import { crossingBand, History } from './history.ts'

test('only experienced results change later choices and restored players remain independent', () => {
  const player = new History(2)
  assert.equal(player.pick(0), 0)
  player.record(0, 0, true)
  player.record(0, 1, true)
  assert.equal(player.pick(0), 0)
  player.record(0, 0, false)
  const saved = JSON.stringify(player)
  const restored = new History(2, JSON.parse(saved))
  assert.equal(restored.pick(0), 1)
  assert.equal(restored.pick(1), 0)
  assert.equal(JSON.stringify(restored), saved)
  restored.record(0, 1, false)
  assert.equal(restored.pick(0), 0)
  assert.equal(player.pick(0), 1)
  assert.throws(() => new History(1, JSON.parse(saved)), RangeError)
})

test('a reflected opening gives the same context before any defender instructions take effect', () => {
  const seed = 260010
  const sighting = passInput(passStart(seed))
  const mirrored = passInput(passStart(seed, true))
  assert.equal(crossingBand(sighting), crossingBand(mirrored))
  // The same distance with the rival moving away cannot predict a future crossing.
  const approaching = [0, 0, 0, .25, 0, -2 / 3]
  assert.equal(crossingBand(approaching), 5)
  assert.notEqual(crossingBand(approaching), crossingBand([...approaching.slice(0, 5), 2 / 3]))
})
