import assert from 'node:assert/strict'
import test from 'node:test'
import { passStart, passOptions } from '../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession } from '../../src/possession.ts'
import { outcome } from '../../src/timing-traces.ts'
import { contacts, preservation } from './contacts.ts'

test('the same 100 ms delay can lose and rescue a pass with identical opening motion', () => {
  // The contrasting pair in stopping/anticipation.md.
  const world = passStart(100027)
  for (const ticks of [4, 16]) {
    const plays = contacts(world, ticks, [1, 0, 1])
    assert.equal(plays.size, 2)
    assert.equal(plays.get(0)!.received, ticks === 4)
    assert.equal(plays.get(1)!.received, ticks === 16)
    for (const [slot, result] of plays) {
      const last = finishPossession(world, passOptions(decisionTicks[slot], ticks))
      assert.equal(result.kick, outcome(last).kickTime)
      assert.equal(result.touch, last.touches.find(t => t.player === 'away-3')?.time ?? null)
      assert.equal(result.clean, outcome(last).clean)
    }
  }
})

test('a common start must keep prior successes and a later decision needs visible evidence', () => {
  const row = (second: number, y: number[]) => ({ x: [[0], [second], [2]], y })
  const rescue = row(1, [0, 1, 1])
  const loss = row(0, [1, 0, 1])
  assert.equal(preservation([rescue, loss, row(0, [0, 0, 0])], 1), 'common')
  // A shared success also needs to be kept. The second observation can
  // distinguish the rescue from the loss, before the final slot.
  const shared = row(1, [1, 1, 0])
  assert.equal(preservation([rescue, loss, shared], 1), 'observable')
  assert.equal(preservation([rescue, loss, row(0, [1, 1, 0])], 1), 'impossible')
})
