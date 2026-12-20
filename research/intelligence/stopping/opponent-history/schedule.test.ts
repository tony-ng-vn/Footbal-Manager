import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar } from './schedule.ts'

test('the schedule pairs both unfamiliar groups and switches between the two plays in one round', () => {
  const turns = new Set<number>()
  const observed = new Set<number>()
  let sawSwitch = false
  for (let first = 76000000; first + 16 <= 76000200; first += 16) {
    const { flip, rounds } = calendar(first)
    assert.deepEqual(calendar(first), { flip, rounds })
    assert.equal(rounds.length, 8)
    turns.add(flip)
    for (const [i, round] of rounds.entries()) {
      for (const key of ['probe', 'target'] as const) {
        const a = round.intermediate[key], b = round.odd[key]
        for (const setting of ['persistent', 'switching', 'independent'] as const) {
          observed.add(a[setting])
          observed.add(b[setting])
          assert.equal(a[setting] % 4, 2)
          assert.equal(b[setting] % 2, 1)
          assert.equal(Math.abs(a[setting] - b[setting]), 1)
        }
        if (i + 1 < flip || (i + 1 === flip && key === 'probe')) {
          assert.equal(a.persistent, a.switching)
        } else {
          sawSwitch ||= a.persistent !== a.switching
          assert([a.persistent, a.switching].includes(a.independent))
          assert.equal(a.persistent % 8, a.switching % 8)
        }
      }
    }
  }
  assert.deepEqual(turns, new Set([4, 5, 6]))
  assert.deepEqual(observed, new Set([1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]))
  assert(sawSwitch)
})
