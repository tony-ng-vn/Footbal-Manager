// node --no-warnings --test research/rl/experiments/09-shot-placement/placed.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { impact } from '../../../../src/physics/strike.ts'
import { RADIUS } from '../../../../src/physics/types.ts'
import { deflection } from '../../../../src/small-match/perception/reach.ts'
import { episode } from '../07-finishing-vs-keeper/drill.ts'
import { passed } from './trace.ts'
import { play } from './worker.ts'

test('the player\'s estimate of an oblique strike matches the contact physics for a firm kick', () => {
  let worst = 0
  // Contact along +x. The boot swings at `swing` m/s, `off` radians from the contact, at a ball rolling at (along, across).
  for (const swing of [8, 12]) for (const off of [-.5, -.3, -.1, 0, .2, .4]) for (const along of [-3, 0, 3]) for (const across of [-3, 0, 2]) {
    const ball = { position: { x: 0, y: 0, z: 0 }, velocity: { x: along, y: across, z: 0 }, spin: { x: -across / RADIUS, y: along / RADIUS, z: 0 } }
    assert.ok(impact(ball, { x: swing * Math.cos(off), y: swing * Math.sin(off), z: 0 }, { x: 1, y: 0, z: 0 }))
    worst = Math.max(worst, Math.abs(Math.atan2(ball.velocity.y, ball.velocity.x) - deflection({ vx: along, vy: across }, 0, off, swing)))
  }
  assert.ok(worst < .01, `worst error ${worst} rad`)
})

test('placing the contact is off by default and changes a chance only when switched on', () => {
  const seeds = [740020000, 740020001, 740020002, 740020003, 740020004, 740020005, 740020006, 740020007]
  const play = (brain?: { placeContact?: boolean }) => seeds.map(seed => episode(seed, { kind: 'ordinary' }, { limit: false, brain }))
  const plain = play()
  assert.deepEqual(play({}), plain)
  assert.deepEqual(play({ placeContact: false }), plain)
  assert.notDeepEqual(play({ placeContact: true }), plain)
})

test('measuring the original chance preserves the result and agrees with a padded replay', () => {
  const arm = { kind: 'ordinary' } as const
  const options = { limit: false, brain: { placeContact: true } }
  let goals = 0
  for (const seed of [748200000, 748200001, 748200004, 748200007]) {
    const outcome = play(seed, arm, options)
    const { through, lofted, keeperGap, ...result }: typeof outcome & { keeperGap?: number } = outcome
    assert.deepEqual(result, episode(seed, arm, options))
    const recorded = play(seed, arm, { ...options, frames: true })
    assert.ok(recorded.replay)
    if (result.direct) {
      goals++
      const { frames, events } = recorded.replay
      const from = events.findLast(e => e.player === 'home-9' && (e.kind === 'strike' || e.kind === 'touch'))!.time
      const expected = passed(frames, events, from)
      for (const frame of frames) frame.players.reverse()
      assert.deepEqual(passed(frames, events, from), expected)
      assert.equal(keeperGap, 'keeperGap' in recorded ? recorded.keeperGap : undefined)
      assert.ok(Number.isFinite(keeperGap))
    }
    assert.deepEqual([through, lofted], [recorded.through, recorded.lofted])
  }
  assert.ok(goals > 0)
})
