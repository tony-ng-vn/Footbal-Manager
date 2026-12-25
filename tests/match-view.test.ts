import assert from 'node:assert/strict'
import test from 'node:test'
import type { FrameImpact, MatchEvent, MatchFrame, Restart } from '../src/small-match/model.ts'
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

test('the ball passes through recorded touches and the goal line before kickoff placement', () => {
  const frames = [sample(0, 15), sample(1, 15.2), sample(2, 15.3)]
  frames[2].ball.x = 0
  const events: MatchEvent[] = [
    { time: .02, kind: 'touch', team: 1, position: { x: 15.1, y: .1 } },
    { time: .03, kind: 'strike', team: 0, position: { x: 15.1, y: .05 } },
    { time: .09, kind: 'goal', team: 0, position: { x: 16.11, y: -.1 } },
    { time: .1, kind: 'restart', team: 1, position: { x: 0, y: 0 }, restart: 'kickoff' },
  ]
  const replay = { seed: 42, frames, events }
  const before = structuredClone(replay)
  const view = timeline(replay)
  view.advance(25)
  assert(Math.abs(view.pose().ball.y - .075) < 1e-8)
  view.advance(15)
  assert(Math.abs(view.pose().ball.x - 15.15) < 1e-8)
  view.advance(55)
  assert.deepEqual(view.pose().ball, { ...events[2].position, z: 0 })
  assert(Math.abs(view.pose().players[0].x - 15.29) < 1e-8)
  view.advance(5)
  assert.deepEqual(view.pose().ball, frames[2].ball)
  assert.deepEqual(replay, before)
})

test('a post redirects the ball between two touches without becoming a player event', () => {
  const frames = [sample(0, 15.5), sample(1, 15.4)]
  frames[0].ball = { x: 15.5, y: 2, z: .04 }
  frames[1].ball = { x: 15.4, y: 2.1, z: .08 }
  const events: MatchEvent[] = [
    { time: .0125, kind: 'strike', team: 0, position: { x: 15.62, y: 2.02 } },
    { time: .0375, kind: 'touch', team: 1, position: { x: 15.65, y: 2.08 } },
  ]
  const post: FrameImpact = { time: .025, part: 'post', position: { x: 15.84, y: 2.05, z: 0 } }
  const replay = { seed: 5, frames, events, frameHits: [post] }
  const before = structuredClone(replay)
  const view = timeline(replay)
  view.advance(25)
  assert.deepEqual(view.pose().ball, post.position)
  view.advance(12.5)
  assert.deepEqual(view.pose().ball, { ...events[1].position, z: .04 })
  assert.deepEqual(view.ticks, [1, 1])
  view.jump(0)
  assert.equal(view.replay.events[view.eventIndex()], events[0])
  view.seek(0)
  view.clock.setPaused(false)
  view.advance(12.5)
  assert.deepEqual(view.pose().ball, { ...events[0].position, z: .02 })
  view.advance(12.5)
  assert.deepEqual(view.pose().ball, post.position)
  assert.deepEqual(replay, before)
})

test('the ball follows the crossbar and post before crossing the line and cutting to kickoff', () => {
  const frames = [sample(0, 15.8), sample(1, 0)]
  frames[0].ball = { x: 15.8, y: 1.84, z: 1.6 }
  frames[1].score = [1, 0]
  const bar: FrameImpact = { time: .025, part: 'bar', position: { x: 16, y: 1.87, z: 1.78 } }
  const post: FrameImpact = { time: .0375, part: 'post', position: { x: 16.05, y: 1.89, z: 1.72 } }
  const events: MatchEvent[] = [
    { time: .045, kind: 'goal', team: 0, position: { x: 16.11, y: 1.88 } },
    { time: .05, kind: 'restart', team: 1, position: { x: 0, y: 0 }, restart: 'kickoff' },
  ]
  const view = timeline({ seed: 5, frames, events, frameHits: [bar, post] })
  view.advance(12.5)
  assert.equal(view.pose().ball.z, 1.69)
  view.advance(12.5)
  assert.deepEqual(view.pose().ball, bar.position)
  view.advance(6.25)
  assert.equal(view.pose().ball.z, 1.75)
  view.advance(6.25)
  assert.deepEqual(view.pose().ball, post.position)
  view.advance(10)
  assert.deepEqual(view.pose().ball, { ...events[0].position, z: post.position.z })
  view.advance(2.5)
  assert.deepEqual(view.pose().ball, frames[1].ball)
  assert.deepEqual(view.highlights.map(h => h.event), [0])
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

test('broadcast keeps the ball in shot and reconstructs the camera on a backwards seek', async () => {
  const { broadcast } = await import('../src/match-view/camera.ts')
  const { Vector3 } = await import('three')
  // A sudden placement across the pitch must not whip the camera towards the new ball.
  const frames = Array.from({ length: 81 }, (_, i) => {
    const frame = sample(i, 12 + i / 40)
    frame.ball.x = i < 40 ? 15 : 0
    return frame
  })
  for (const aspect of [1.8, .55]) {
    const shot = broadcast(frames, aspect)
    const previous = shot(0).position.clone()
    for (const f of frames) {
      const camera = shot(f.tick)
      const ball = new Vector3(f.ball.x, 0, f.ball.y).project(camera)
      assert(Math.max(Math.abs(ball.x), Math.abs(ball.y)) < .95)
      assert(camera.position.distanceTo(previous) < .8)
      previous.copy(camera.position)
    }
    const point = shot(37.5).position.clone()
    shot(8)
    assert(shot(37.5).position.equals(point))
  }
})

test('a shot and its goal form one highlight and returning restores a selected event', () => {
  const frames = Array.from({ length: 240 }, (_, i) => sample(i, i / 20))
  const event = { team: 0, position: { x: 1, y: 1 } } as const
  const events: MatchEvent[] = [
    { ...event, time: .5, kind: 'touch' },
    { ...event, time: 4, kind: 'strike', action: 'shoot' },
    { ...event, time: 4.68, kind: 'goal' },
    { ...event, time: 4.7, kind: 'restart', restart: 'kickoff' },
    { ...event, time: 10, kind: 'strike', action: 'shoot' },
  ]
  const run = timeline({ seed: 42, frames, events })
  assert.deepEqual(run.highlights.map(h => h.event), [2, 4])
  run.jump(2)
  run.preview(run.highlights)
  assert(run.clock.tick < run.ticks[1])
  run.advance(6000)
  assert.equal(run.reel?.index, 1)
  run.advance(6000)
  assert.equal(run.clock.tick, run.ticks[2])
  assert.equal(run.eventIndex(), 2)
  assert(run.clock.paused)
  run.preview(run.highlights, true)
  run.returnToMatch()
  assert.equal(run.clock.paused, false)
  run.preview(run.highlights)
  run.seek(5)
  assert.equal(run.reel, undefined)
  assert.equal(run.clock.tick, 5)
})

test('a match without a shot offers recorded changes of control across live play', () => {
  const frames = Array.from({ length: 110 }, (_, i) => sample(i, i / 20))
  const events: MatchEvent[] = [
    { kind: 'control', team: 0, position: { x: 1, y: 0 }, time: 1 },
    { kind: 'restart', team: 1, position: { x: 2, y: 0 }, time: 2 },
    { kind: 'control', team: 1, position: { x: 3, y: 0 }, time: 3 },
    { kind: 'control', team: 0, position: { x: 4, y: 0 }, time: 4 },
  ]
  const run = timeline({ seed: 42, frames, events })
  assert.deepEqual(run.highlights.map(h => h.event), [3])
  assert.equal(run.highlights[0].end, frames.length - 1)
})

test('explicit whole ticks skip interpolation even when paused between frames', t => {
  const frames = [sample(0, 0), sample(1, 1), sample(2, 2)]
  const view = timeline({ seed: 1, frames, events: [] })
  view.advance(25)
  view.clock.setPaused(true)
  const interpolate = t.mock.method(view.clock, 'interpolated')
  assert.equal(view.pose(1), frames[1])
  assert.equal(view.pose(view.end), frames[2])
  assert.equal(interpolate.mock.callCount(), 0)
  assert.deepEqual(view.pose(), view.pose(.5))
  view.seek(0)
  assert.equal(view.pose(), frames[0])
})

test('random-access broadcast samples use the same contact path without moving the clock', () => {
  const hit: FrameImpact = { time: .025, part: 'post', position: { x: 8, y: 4, z: .18 } }
  const playback = timeline({ seed: 1, frames: [sample(0, 7.6), sample(1, 7.8)], events: [], frameHits: [hit] })
  const start = playback.clock.tick
  assert.deepEqual(playback.pose(.5).ball, hit.position)
  assert.equal(playback.pose(.75).tick, .75)
  assert.equal(playback.clock.tick, start)
  assert.equal(playback.clock.paused, false)
})
