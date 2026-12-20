import assert from 'node:assert/strict'
import test from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import { simulate } from '../../../../src/small-match/engine.ts'
import type { Belief } from '../../../../src/small-match/model.ts'
import { motor } from '../../../../src/small-match/movement.ts'
import { makeBrain } from '../../../../src/small-match/player.ts'
import { defaultProfile, makeSupport } from '../../../../src/small-match/team.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { checkpoints, continueMatch, game, horizon } from '../../../small-match/release/trials.ts'

test('both support profiles survive a saved decision and subsequent branches', () => {
  const seed = 78400000, tick = 3 * TICK_HZ, seconds = tick / TICK_HZ + horizon
  const profiles = [{ ...defaultProfile, depth: .25 }, { ...defaultProfile, depth: .60 }] as const
  const views: Belief[] = [], resumed: Belief[] = []
  const observe = (view: Belief) => { if (view.tick >= tick) views.push(view) }
  const original = simulate({ seed, seconds, motor, brains: [
    makeBrain(makeSupport(profiles[0]), { observe }), makeBrain(makeSupport(profiles[1]), { observe }),
  ] })
  assert.notDeepEqual(original.frames.at(-1), game(seed, () => 'go', seconds).frames.at(-1))
  assert.ok(isDeepStrictEqual(game(seed, () => 'go', seconds, undefined, profiles), original),
    'The opening match lost its support settings')
  const at = checkpoints(seed, new Set([tick]), profiles).get(tick)!
  const saved = structuredClone(at)
  continueMatch(at, () => 'delay')
  const replay = continueMatch(at, () => 'go', view => resumed.push(view))
  assert.ok(isDeepStrictEqual(replay.frames, original.frames.slice(tick)), 'The branch lost its support settings')
  assert.deepEqual(replay.events, original.events.slice(at.state.eventCount))
  assert.deepEqual(resumed, views)
  assert.deepEqual(at, saved)
})
