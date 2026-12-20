import assert from 'node:assert/strict'
import test from 'node:test'
import { paired, report } from './report.ts'

test('an opening is one unit even with repeated losses and swapped sides', () => {
  const row = (seed: number, n: number, net: number) => ({ seed, n, net })
  const a = row(1, 2, 2), b = row(2, 1, -1), c = row(3, 0, 0)
  const together = paired([a, b, c])
  const split = paired([row(1, 1, 1), b, row(1, 1, 1), c])
  assert.deepEqual(together, split)
  assert.equal(together.delta, 33.333)
  // The nonzero seed residuals are 4/3 and -4/3. Include seed 3 in G.
  const half = 1.96 * Math.sqrt(1.5 * 32 / 9) / 3
  assert.deepEqual(together.interval, [1/3 - half, 1/3 + half].map(x => Number((x * 100).toFixed(3))))
  assert.equal(paired([c, row(4, 1, 0)]).interval, null)
})

test('a truncated final panel cannot be reported as complete', () => {
  assert.throws(() => report('primary', ''), /Incomplete/)
})
