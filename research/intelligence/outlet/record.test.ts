import assert from 'node:assert/strict'
import test from 'node:test'
import type { Intent, MatchFrame, Runner } from '../../../src/small-match/model.ts'
import { audit, type Recording } from './record.ts'
import { sightLog } from './openings.ts'

const self: Runner = { id: 'a', team: 0, number: 3, keeper: false, x: -1, y: 0, vx: 0, vy: 0, facing: 0 }
const rival = { ...self, id: 'c', team: 1 as const, x: 0, y: 1.5 }
const ball = { x: 0, y: 0, z: 0 }
const pass: Intent = { action: 'pass', target: ball, facing: 0, swing: 9, aim: { x: 15, y: 0 }, reason: '' }
const hold: Intent = { ...pass, action: 'hold', swing: 0 }
const boot = { x: 0, y: 0, swing: 0, phase: 0, plant: 1 as const }

function sample(): Recording {
  const frames: MatchFrame[] = [hold, pass, pass, hold, pass].map((plan, tick) => ({
    tick, score: [0, 0], ball, players: [self, rival], intents: [plan, hold], boots: [boot, boot],
  }))
  frames[2].players.reverse()
  frames[2].intents.reverse()
  frames[4].boots[0] = { ...boot, swing: 1 }
  const teams = [0, 1].map(() => ({ roster: [{ number: 3, peripheral: 0 }] }))
  return { seed: 1, hz: 20, frames, events: [], config: { seed: 1, teams, halfSeconds: 60 } }
}

test('count each fresh request once by observer identity even if the frame order changes', () => {
  const replay = sample()
  // The defender moves out of view. The observer still remembers the earlier sighting.
  replay.frames[1].players[1] = { ...rival, x: -4 }
  const { fresh, requests, qualifyingFrames } = audit(replay)
  assert.equal(fresh, 1)
  assert.equal(qualifyingFrames, 3)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].rivals[0].age, .05)
  assert.equal(requests[0].pressure, .45)
  assert.equal(requests[0].outcome, 'incomplete')
})

test('a long flight is recorded even when the passer was already swinging', () => {
  const replay = sample()
  replay.frames[1].boots[0] = { ...boot, swing: 2 }
  replay.events.push(
    { time: .11, kind: 'strike', action: 'pass', team: 0, player: 'a', position: ball },
    { time: .17, kind: 'touch', team: 1, player: 'c', position: { x: 13.5, y: 0 } },
    { time: .19, kind: 'control', team: 1, player: 'c', position: { x: 13.6, y: 0 } })
  const report = audit(replay)
  assert.equal(report.requests.length, 0)
  assert.equal(report.flights[0].travelMetres, 13.5)
  assert.equal(report.flights[0].direct, false)
})

test('reject a gap in private history, ambiguous identities and missing sight profiles', () => {
  const gap = sample(), duplicate = sample(), missing = sample()
  gap.frames.splice(1, 1)
  duplicate.frames[1].players[1] = self
  missing.config.teams[0].roster = []
  assert.throws(() => audit(gap), /tick/)
  assert.throws(() => audit(duplicate), /identity/)
  assert.throws(() => audit(missing), /profile/)
})

test('a missing or misattributed receiver cannot make an apparent reception direct', () => {
  for (const player of [undefined, 'missing', 'c']) {
    const replay = sample()
    const position = { x: 14, y: 0 }
    replay.events.push(
      { time: .06, kind: 'strike', action: 'pass', team: 0, player: 'a', position: ball },
      { time: .10, kind: 'touch', team: 0, player, position },
      { time: .19, kind: 'control', team: 0, player, position })
    assert.throws(() => audit(replay), /actor/)
  }
})

test('the live comparison detects the wrong observer profile even if all pass plans remain unchanged', () => {
  const opening = sample()
  const a = sightLog(), b = sightLog()
  audit(opening, a.observe)
  opening.config.teams[0].roster[0].peripheral = 1
  audit(opening, b.observe)
  assert.equal(a.count, 10)
  assert.notEqual(a.digest(), b.digest())
})

test('the explanation follows the passer up to contact and never decides the score', () => {
  const data = sample()
  data.events.push({ time: .15, kind: 'strike', action: 'pass', team: 0, player: 'a', position: ball })
  const original = audit(data).requests[0]
  data.frames[2].intents[1] = { ...pass, reason: 'Try a different runner.' }
  const updated = audit(data).requests[0]
  assert.deepEqual(updated.explanations, [
    { tick: 1, reason: '' }, { tick: 2, reason: 'Try a different runner.' },
  ])
  assert.deepEqual({ ...updated, explanations: original.explanations }, original)
})
