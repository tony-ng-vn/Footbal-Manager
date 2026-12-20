import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Belief } from '../../../../../src/small-match/model.ts'
import { compare, type Choose, type Picked } from '../choice/rank.ts'
import { changes, type history } from './history.ts'

type Frozen = { parent: Belief, glance: Belief, entry: Picked, delay: number }
export type Pick = ReturnType<typeof compare>['before']
export type Sample = ReturnType<typeof timeline>[number]

export function timeline(choose: Choose, observations: ReturnType<typeof history>,
    { parent, glance, entry, delay }: Frozen, usual: Pick, full: Pick) {
  assert.equal(observations.duration, delay)
  const team = parent.self.team
  function price(others: Belief['others']) {
    // Only the opponent tracks enter the comparison. The receiver still
    // has the original fresh ball and the original estimate of teammate runs.
    const replay = compare(choose, entry, parent, { ...parent, others })
    assert.deepEqual(replay.before, usual)
    assert(replay.after)
    const fromUsual = changes(parent.others, others, team)
    const toFull = changes(others, glance.others, team)
    if (!fromUsual.sight.length && !fromUsual.motion.length) assert.deepEqual(replay.after, usual)
    if (!toFull.sight.length && !toFull.motion.length) assert.deepEqual(replay.after, full)
    return { pick: replay.after, fromUsual, toFull }
  }
  return Array.from({ length: delay + 1 }, (_, cut) => {
    const { early, late } = observations.at(cut)
    if (cut === 0 || cut === delay) {
      assert.deepEqual(early, (cut ? glance : parent).others)
      assert.deepEqual(late, (cut ? parent : glance).others)
    }
    return { ms: cut * 1000 / TICK_HZ, early: price(early), late: price(late) }
  })
}
