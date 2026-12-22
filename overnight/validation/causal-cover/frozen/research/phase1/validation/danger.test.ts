import assert from 'node:assert/strict'
import test from 'node:test'
import type { MatchEvent } from '../../../src/small-match/model.ts'
import { cover, timeline } from './danger.ts'

function event(time: number, kind: MatchEvent['kind'], team: 0 | 1): MatchEvent {
  return { time, kind, team, player: team ? 'away' : 'passer', position: { x: 0, y: 0 } }
}

test('interleaved glances, an unsettled pass or a whistle cannot award a turnover', () => {
  const result = timeline([
    event(.05, 'touch', 0), event(.3, 'control', 0), event(.5, 'touch', 1), event(.51, 'touch', 0),
    event(.7, 'control', 0), event(.8, 'strike', 1), event(1, 'control', 1),
    event(1.3, 'control', 1), event(1.6, 'out', 1), event(2, 'restart', 0),
    event(2.3, 'control', 0)
  ], 60)
  assert.deepEqual(result.losses.map(x => [x.previous.player, x.gain.time, x.stop]), [['passer', 1, 1.6]])
  assert.equal(result.contactFlips, 3)
  assert.equal(result.quietFrom[11], Infinity)
  assert.equal(result.quietFrom[14], .7)
  assert.equal(result.quietFrom[32], Infinity)
})

test('coverage uses native frame IDs and elapsed seconds for nonzero 25 Hz starts', () => {
  const rows = Array.from({ length: 80 }, (_, i) => ({
    tick: i + 2499, ball: { x: 0, y: 1 },
    players: [{ id: 'actor', keeper: false, team: 0 as const, x: 7 - .08 * i, y: 1 }]
  }))
  const r = cover(rows, { previous: event(99, 'control', 0), gain: event(100, 'control', 1), stop: 104 }, 0, 25)
  assert.equal(r.entered, 2524)
  assert.ok(Math.abs(r.seconds! - .96) < 1e-8)
})

test('the pre-loss teammate stays fixed even when another reaches first, and a regain stops the clock', () => {
  const { losses } = timeline([event(.2, 'control', 0), event(1.025, 'control', 1)], 100)
  const player = (id: string, x: number) => ({ id, x, y: 0, team: 0 as const, keeper: false })
  const frames = Array.from({ length: 101 }, (_, i) => ({
    tick: i, ball: { x: 0, y: 0 }, players: [
      player('passer', 1), player('nearest', 7 - Math.max(0, i - 20) * .1),
      player('other', 8 - Math.max(0, i - 20) * .2)
    ]
  }))
  const result = cover(frames, losses[0])
  assert.equal(result.runner, 'nearest')
  assert.equal(result.entered, 40)
  assert.ok(Math.abs(result.seconds! - .975) < 1e-9)
  assert.equal(result.stationary, null)
  assert.equal(result.gainMetres, 2)
  assert.equal(cover(frames, losses[0], 10).entered, 50)
  assert.equal(cover(frames, losses[0], Infinity).status, 'miss')
  assert.equal(cover(frames, { ...losses[0], stop: 1.9 }).status, 'censored')
  // An incoming ball creates proximity even when the runner never moves.
  frames[21].ball.x = 2.5
  const passive = cover(frames, losses[0], Infinity)
  assert.equal(passive.entered, 21)
  assert.equal(passive.gainMetres, 0)
  frames[20].players[1].x = 4
  assert.equal(cover(frames, losses[0]).status, 'already')
})
