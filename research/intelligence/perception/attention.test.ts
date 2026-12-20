import assert from 'node:assert/strict'
import test from 'node:test'
import { forecastTrial } from '../../../src/forecast-trial.ts'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, observe, type Observation } from '../../../src/possession.ts'
import { defenseFor } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { intermediateFor } from '../stopping/comparison.ts'
import { attention, play } from './attention.ts'

test('a missed look neither observes the world nor removes a legal action time', () => {
  const world = passStart(254000)
  const visible = () => observe(world, world.players[0], false)
  const hidden = new Proxy({} as Observation, {
    get() { throw new Error('Read a hidden observation') },
  })
  function stub(first: number, stale = false) {
    const seen: number[][] = []
    const reader = attention(x => {
      const index = seen.push(x) - 1
      return { index, start: [first, 4, 2][index] }
    }, 2, stale)
    assert.equal(reader.shouldStart(visible()), false)
    return { reader, seen }
  }
  const carry = stub(1)
  assert.equal(carry.reader.shouldStart(hidden), true)
  assert.equal(carry.reader.looks, 1)
  assert.equal(stub(1, true).reader.shouldStart(hidden), false)

  const later = stub(4)
  assert.equal(later.reader.shouldStart(hidden), false)
  world.players[2].vx += 1
  assert.equal(later.reader.shouldStart(visible()), true)
  assert.equal(later.reader.looks, 2)
  assert.deepEqual(later.seen[1], later.seen[0])
  assert.notDeepEqual(later.seen[2], later.seen[0])
})

test('the full reader matches Match Lab and each sparse start replays with identical physics', () => {
  for (let seed = 254000; seed < 254032; seed++) {
    const normal = play(seed, defenseFor(seed))
    const watch = forecastTrial(seed, 'Watch #3')
    assert.equal(normal.full.slot, watch.selected)
    assert.equal(normal.full.looks, watch.looks.length)
    assert.deepEqual(normal.full.result, outcome(watch.samples.at(-1)!))
    assert.equal(normal.opening.slot, watch.looks[0].start)
    for (const row of [normal, play(seed, intermediateFor(seed))]) {
      assert.equal(row.opening.slot, normal.opening.slot)
      for (const choice of [row.sparse, row.stale]) {
        assert.equal(choice.looks, 1 + Math.floor(choice.slot / 2))
        const start = passStart(seed)
        const replay = finishPossession(start, passOptions(decisionTicks[choice.slot], row.runTicks))
        assert.deepEqual(choice.result, outcome(replay))
      }
    }
  }
})
