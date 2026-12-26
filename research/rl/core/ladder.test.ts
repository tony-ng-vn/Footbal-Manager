import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ladder, type LadderRequest } from './ladder.ts'
import { Pool } from './pool.ts'

test('ladder intervals collapse for constant points, but vary with the opening', async t => {
  const request: LadderRequest = {
    experiment: 'test', title: 'test', env: '3v3', seeds: [1, 2],
    entries: ['a', 'b'].map((id, step) => ({ id, label: id, step, kind: step ? 'checkpoint' : 'baseline', spec: { label: id } })),
  }
  // Two draws and two home wins both give each team one point.
  let vary = false
  t.mock.method(Pool.prototype, 'run', async () =>
    [[0, 0], [0, 0], [1, 0], vary ? [0, 1] : [1, 0]].map(score => ({ score, seconds: 60 })))
  const stable = (await ladder(request)).entries[1]
  assert.deepEqual([stable.lo, stable.hi, stable.draws, stable.wins, stable.losses], [1000, 1000, 2, 1, 1])
  vary = true
  const changed = (await ladder(request)).entries[1]
  assert.ok(changed.lo < changed.elo && changed.elo < changed.hi)
})
