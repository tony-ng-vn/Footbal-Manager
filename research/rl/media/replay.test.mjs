import assert from 'node:assert/strict'
import test from 'node:test'
import { timeline } from '../../../src/match-view/timeline.ts'
import { record } from '../core/record.ts'
import { timeMap } from './web/time.js'
import { periods } from './hero/period.js'
import { slim, withMeta } from './lib/io.mjs'
import { ballTrail, playerTrail, prepare, sample } from './web/replay.js'

function frame(tick, x, z = 0) {
  return { tick, score: [0, 0], ball: { x, y: 0, z }, boots: [],
    players: [{ id: 'a', team: 0, x, y: 0, facing: 0 }] }
}

test('cropped footage follows the recorded bar, post, goal and final kickoff', () => {
  const last = { ...frame(21, 0), score: [1, 0], restart: { kind: 'kickoff' }, control: 'a', intents: [{ action: 'pass' }] }
  const replay = withMeta({ seed: 5, frames: [frame(19, 15), frame(20, 15.8, 1.6), last], frameHits: [
    { time: .98, part: 'post', position: { x: 16, y: 2, z: 1 } },
    { time: 1.025, part: 'bar', position: { x: 16, y: 1.87, z: 1.78 } },
    { time: 1.0375, part: 'post', position: { x: 16.05, y: 1.89, z: 1.72 } },
  ], events: [
    { time: 1.045, kind: 'goal', position: { x: 16.11, y: 1.88 } },
    { time: 1.05, kind: 'restart', position: { x: 0, y: 0 } },
  ] })
  const rp = prepare(slim(replay, 1, 1.05, 0))
  assert.equal(rp.frameHits.length, 2)
  for (const hit of rp.frameHits) assert.deepEqual(sample(rp, hit.time).ball, hit.position)
  assert.deepEqual(sample(rp, 1.049).ball, { x: 16.11, y: 1.88, z: 1.72 })
  const end = sample(rp, 1.05)
  assert.deepEqual(end.ball, last.ball)
  assert.equal(end.players[0].x, 0)
  assert.equal(end.players[0].action, 'pass')
  assert.equal(end.players[0].has, true)
  assert.equal(end.restart, 'kickoff')
  assert.deepEqual(end.score, [1, 0])
})

test('a short placement breaks even a trail that skips the restart tick', () => {
  const frames = [frame(0, 0), { ...frame(1, .9), restart: { kind: 'throw' } }, frame(2, 1)]
  const rp = prepare(slim(withMeta({ frames, events: [] })))
  assert.equal(sample(rp, .025).ball.x, 0)
  assert.deepEqual(ballTrail(rp, .1, .1, 1), [frames[2].ball])
  assert.equal(playerTrail(rp, 0, .1, .1, 1).length, 2)
})

test('11v11 footage finishes the first half before switching to kickoff at the same tick', async () => {
  const replay = await record({ env: '11v11', seed: 5, home: { label: 'a', plan: 'possession' },
    away: { label: 'b', plan: 'intensity' }, halfSeconds: 1, from: .9, to: 1.1 })
  const rp = prepare(slim(replay))
  const [first, second] = periods({ ...replay, frames: replay.frames.map((f, tick) => ({ ...f, tick })),
    events: replay.events.map(e => ({ ...e, time: e.time - .9 })) })
  assert.equal(second.first, 2)
  assert.equal(second.events[0].kind, 'restart')
  const before = timeline(first).pose(1.5), after = timeline(second).pose(0)
  const player = (t) => sample(rp, t).players[0].x
  assert.ok(Math.abs(player(.975) - before.players[0].x) < .001)
  assert.ok(Math.abs(player(1) - after.players[0].x) < .001)
  assert.ok(Math.abs(player(1) - player(.975)) > 10)
  assert.equal(playerTrail(rp, 0, 1, .05, 1).length, 1)
})

test('slow motion and holds preserve first showings and distinct tail speeds', () => {
  const spec = { from: 1, to: 3, slowmo: [{ from: 2, to: 4, rate: .5 }] }
  const hero = timeMap(spec, [], .4, .6)
  assert.equal(hero.total, 4)
  assert.equal(hero.at(.1).t, 1)
  assert.equal(hero.at(3.5).rate, .5)
  const clip = timeMap(spec, [{ at: 2.5, seconds: 1 }], .5, .5, 1)
  assert.equal(clip.outputAt(2.5), 2.5)
  assert.equal(clip.at(3).t, 2.5)
  assert.equal(clip.at(4.75).rate, 1)
})
