import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Fixture } from '../../../src/eleven/match.ts'
import type { Belief, MatchFrame, MatchEvent } from '../../../src/small-match/model.ts'
import { seconds, type Sample } from './motion.ts'

// Run the exact same external benchmark from the root of either checkout.
const source = (file: string) => pathToFileURL(resolve('src', file)).href
const { match, reference }: typeof import('../../../src/eleven/match.ts') = await import(source('eleven/match.ts'))
const { TICK_HZ } = await import(source('types.ts'))

// A passive observer of the ordinary 11v11 match. No state or requests are overridden.
export function capture(fixture: Fixture, duration = seconds) {
  assert.equal(TICK_HZ, 20)
  assert.equal(fixture.pitch.length, 105)
  assert.equal(fixture.pitch.width, 68)
  const frames: MatchFrame[] = [], events: MatchEvent[] = [], tracks: Sample[] = []
  const ages: Map<string, number>[] = []
  const ids: string[] = []
  const digest = createHash('sha256')
  const observe = ({ self, tick, ball }: Belief) => {
    if (ball) (ages[tick] ??= new Map()).set(self.id, ball.age)
  }
  for (const { frame: f, period, events: batch } of match(fixture, { seconds: duration, observe })) {
    assert.equal(f.tick, frames.length)
    assert.equal(period, 1)
    const players = f.players.filter(p => !p.keeper)
    assert.equal(players.length, 20)
    if (!f.tick) {
      ids.push(...f.players.map(p => p.id))
      assert.equal(new Set(ids).size, 22)
    }
    assert.equal(f.players.length, ids.length)
    assert.ok(f.players.every((p, i) => Number.isFinite(p.x + p.y) && p.id === ids[i] &&
      (!f.tick || (p.team === frames[0].players[i].team && p.keeper === frames[0].players[i].keeper))))
    assert.ok(Number.isFinite(f.ball.x + f.ball.y + f.ball.z))
    for (const e of batch) {
      assert.ok(e.time >= (events.at(-1)?.time ?? 0) && e.time <= f.tick / TICK_HZ + 1e-9)
      if (e.kind === 'control' || e.kind === 'strike' || e.kind === 'touch') {
        assert.ok(f.players.some(p => p.id === e.player && p.team === e.team))
      }
      events.push(e)
    }
    frames.push(f)
    tracks.push({ time: f.tick / TICK_HZ, period, live: !f.restart, ball: f.ball, players })
    digest.update(JSON.stringify([f.tick, f.ball, f.players, f.restart, f.score, batch]))
  }
  assert.equal(frames.length, duration * TICK_HZ + 1)
  const outfield = frames[0].players.filter(p => !p.keeper)
  return { frames, events, tracks, ages, outfield, digest: digest.digest('hex') }
}
export type Passage = ReturnType<typeof capture>
export { reference }
