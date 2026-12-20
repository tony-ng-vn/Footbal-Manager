import assert from 'node:assert/strict'
import test from 'node:test'
import { match, reference } from '../src/eleven/match.ts'
import { Archive, record } from '../src/eleven/recording.ts'
import { strip } from '../src/eleven-view/presentation.ts'
import { TICK_HZ } from '../src/types.ts'

test('uneven chunks preserve every event, final frame and private sightings through halftime', () => {
  const config = reference(20261220)
  config.halfSeconds = 11
  const gaze = new Map<number, Map<string, number | undefined>>()
  const expected = [...match(config, { observe(view) {
    if (!gaze.has(view.tick)) gaze.set(view.tick, new Map())
    gaze.get(view.tick)!.set(view.self.id, view.gaze)
  } })]
  for (const chunk of [37, 200]) {
    const archive = new Archive()
    for (const data of record(config, chunk)) archive.append(structuredClone(data))
    assert.deepEqual(archive.events, expected.flatMap(s => s.events))
    assert.deepEqual(archive.changes, expected.flatMap(s => s.changes))
    assert.deepEqual(archive.final, expected.at(-1)!.frame)
    for (const tick of [0, 36, 37, 199, 200, 219, 220, 240, 440, 6, 0]) {
      const sample = archive.frame(tick)
      const frame = expected[tick].frame
      assert.equal(sample.tick, tick)
      assert.deepEqual(sample.score, frame.score)
      assert.equal(sample.players.length, 22)
      for (const [i, player] of sample.players.entries()) {
        assert.equal(player.id, frame.players[i].id)
        const eyes = sample.beliefs[i]
        assert.equal(eyes.self.id, player.id)
        assert.equal(eyes.gaze, Math.fround(gaze.get(tick)!.get(player.id)!))
        assert(Math.abs(player.x - frame.players[i].x) < .00001)
        assert(Math.abs(sample.boots[i].phase - frame.boots[i].phase) < .00001)
        const decision = archive.inspect(tick, i)
        assert.equal(decision.gaze, Math.fround(gaze.get(decision.tick)!.get(player.id)!))
        assert(decision.tick <= tick && tick - decision.tick < 4)
        assert.equal(decision.reason, expected[decision.tick].frame.intents[i].reason)
        assert(!decision.tracks.some(p => p.id === player.id))
      }
    }
    // The same tick can be displayed from either overlapping strip.
    // Animate on absolute time while replaying each contact at its local time.
    for (const tick of [119, 120, 219, 220, 340, 120]) {
      const { first, frames, impacts } = strip(archive, config, tick)
      assert.equal(impacts.firstTick + frames[tick - first].tick, tick)
      const start = first / TICK_HZ, end = (first + frames.length - 1) / TICK_HZ
      assert.deepEqual(impacts.events, archive.events.filter(e => e.time >= start && e.time <= end)
        .map(e => ({ ...e, time: e.time - start })))
    }
    assert.throws(() => archive.frame(441))
  }
})

test('a keeper sees only their last recorded estimate with elapsed time, including after a seek', () => {
  const config = reference(83167)
  config.halfSeconds = 1.05 // ends change between two 5 Hz traces
  const archive = new Archive()
  for (const data of record(config, 3)) archive.append(data)
  for (const tick of [0, 3, 4, 19, 20, 21, 23, 24, 3]) {
    const frame = archive.frame(tick)
    for (const [index, seen] of frame.beliefs.entries()) {
      const trace = archive.inspect(tick, index)
      if (!seen.self.keeper || (tick >= 21 && trace.tick < 21) || !trace.ball) {
        assert.equal(seen.ball, undefined)
      } else {
        assert.deepEqual(seen.ball, { ...trace.ball, age: trace.ball.age + (tick - trace.tick) / 20 })
      }
    }
  }
})
