import assert from 'node:assert/strict'
import test from 'node:test'
import { reproduce, summarizeWindows, type Row } from './summary.ts'
import type { Pick, Sample } from './timeline.ts'

const pass: Pick = { action: 'pass', receiver: 'm', aim: { x: 8, y: 0 }, swing: 5, candidates: ['m', 'n'] }
const carry: Pick = { ...pass, action: 'carry', receiver: null, swing: 3 }
const other = { ...pass, receiver: 'n' }
const tracks = { sight: [], motion: [] }
const side = (pick: Pick) => ({ pick, fromUsual: tracks, toFull: tracks })

test('count the actual receiver and retain opposing and joint effects', () => {
  const one = (early: Pick, late: Pick, full = pass) =>
    ({ usual: carry, full, early: side(early), late: side(late), hasLater: true })
  assert.deepEqual(reproduce([
    one(pass, other), one(carry, pass), one(pass, pass), one(carry, other),
    one(pass, pass, carry), one(carry, carry, carry),
  ]), { earlyOnly: 1, lateOnly: 1, either: 1, together: 1, cancelled: 1 })
})

test('keep an early choice out of the later denominator and preserve losses and exclusions', () => {
  function cut(ms: number, a: Pick, b: Pick): Sample {
    return { ms, early: side(a), late: side(b) }
  }
  const row = (cuts: Row['cuts'], tick: number): Row => ({ seed: 1, team: 0, press: .64, player: 'p', tick, cuts })
  const early = [cut(0, pass, carry), cut(50, carry, pass), cut(100, carry, pass)]
  const late = [...early, cut(150, carry, pass), cut(200, carry, pass), cut(250, carry, pass), cut(300, carry, pass)]
  const [group] = summarizeWindows([row(null, 0), row([], 1), row(early, 2), row(late, 3)], [1])
  assert.deepEqual([group.total, group.noChoice, group.excluded, group.matched], [4, 1, 1, 2])
  const [first, later] = group.byTime
  assert.equal(first.early.lost, 2)
  assert.deepEqual([later.noLater, later.early.lost, later.addEarly.lost, later.late.lost], [1, 1, 1, 0])
})
