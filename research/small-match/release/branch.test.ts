import assert from 'node:assert/strict'
import test from 'node:test'
import { watch } from '../../../src/small-match/index.ts'
import type { Belief } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { checkpoints, continueMatch, horizon } from './trials.ts'

test('another choice can be tried without changing the original body, memories or events', () => {
  const seed = 61, tick = 10 * TICK_HZ + 3
  const replay = watch(seed, tick / TICK_HZ + horizon)
  const checkpoint = checkpoints(seed, new Set([tick])).get(tick)!
  continueMatch(checkpoint, () => 'reconsider')
  const beliefs: Belief[] = []
  const same = continueMatch(checkpoint, () => 'go', view => beliefs.push(view))
  const reference = replay.frames.slice(tick)
  assert.deepEqual(same.events, replay.events.slice(checkpoint.state.eventCount))
  assert.deepEqual(same.frames, reference.map(({ beliefs, ...frame }) => frame))
  assert.deepEqual(beliefs, reference.flatMap(frame => frame.beliefs))
})
