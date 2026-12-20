import assert from 'node:assert/strict'
import test from 'node:test'
import type { MatchEvent, MatchFrame, Restart } from '../src/small-match/model.ts'
import { timeline } from '../src/match-view/timeline.ts'

function sample(tick: number, x: number, restart?: Restart): MatchFrame {
  return {
    tick, restart, ball: { x, y: 0, z: 0 }, score: [0, 0],
    players: [{ id: 'a', x, y: 1, facing: 0, number: 8, team: 0, keeper: false, vx: 0, vy: 0 }],
    intents: [{ action: 'hold', target: { x, y: 1 }, facing: 0, reason: 'Wait.', swing: 0 }],
    boots: [{ x: x + .4, y: 1, phase: tick ? .1 : Math.PI * 2 - .1, plant: 0, swing: 0 }],
  }
}

test('only the ball cuts to a restart spot as players keep running', () => {
  const restart: Restart = { kind: 'kickoff', team: 1, taker: 'b', spot: { x: 0, y: 0 } }
  const frames = [sample(0, 15), sample(1, 16), sample(2, 15.8, restart), sample(3, 15.6, restart)]
  frames[2].ball.x = frames[3].ball.x = 0
  const before = structuredClone(frames)
  const view = timeline({ frames, events: [], seed: 5 })
  view.clock.advance(25)
  const { players, ball, boots } = view.pose()
  assert.equal(players[0].x, 15.5)
  assert.equal(ball.x, 15.5)
  assert.ok(Math.abs(boots[0].x - 15.9) < 1e-8)
  assert.ok(Math.abs(Math.sin(boots[0].phase)) < 1e-8)
  view.clock.advance(50)
  assert.equal(view.pose().ball.x, 16)
  assert.equal(view.pose().players[0].x, 15.9)
  assert.ok(Math.abs(view.pose().boots[0].x - 16.3) < 1e-8)
  view.clock.advance(50)
  assert.ok(Math.abs(view.pose().players[0].x - 15.7) < 1e-8)
  assert.equal(view.pose().ball.x, 0)
  assert.deepEqual(frames, before)
})

test('sub-tick and simultaneous events are individually reachable and full time stops', () => {
  const frames = [sample(0, 0), sample(1, 1), sample(2, 2)]
  const events: MatchEvent[] = [
    { time: .008, kind: 'strike', team: 0, position: { x: 0, y: 0 } },
    { time: .05, kind: 'control', team: 1, position: { x: 1, y: 0 } },
  ]
  const view = timeline({ frames, events, seed: 8 })
  assert.equal(view.eventIndex(), -1)
  view.jump(0)
  assert.equal(view.clock.tick, 1)
  assert.equal(view.clock.paused, true)
  assert.equal(view.eventIndex(), 0)
  view.jump(1)
  assert.equal(view.clock.tick, 1)
  assert.equal(view.eventIndex(), 1)
  view.seek(0)
  assert.equal(view.eventIndex(), -1)
  view.clock.setPaused(false)
  view.clock.advance(200)
  assert.equal(view.clock.tick, 2)
  assert.equal(view.clock.paused, true)
  assert.equal(view.eventIndex(), 1)
})
