import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { match, reference, sideline } from '../../../src/eleven/match.ts'
import { formation } from '../../../src/eleven/formation.ts'
import { makeCoach } from '../../../src/eleven/coaching.ts'
import { squadBrain } from '../../../src/eleven/decisions.ts'
import { attacks } from '../../../src/small-match/rules/boundary.ts'
import { stream, substeps } from '../../../src/small-match/engine.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { baseline, distance } from './evaluate.mjs'

const stock = await import(baseline)
const original = await import(new URL('decisions.ts', baseline))
const xy = p => [p.x, p.y]

// A research intervention only. Run the same 22 brains, coaches, referee and
// physics as the first half of match(). Only the focal player's request can
// change at the split. Warm both versions on that player's same sight history.
export function* focus(game, id, split, seconds, observe) {
  const { teams, seed, pitch, homeDirection: home, opening, offside } = game
  assert(seconds < game.halfSeconds)
  const period = formation(seed, pitch, teams.map(t => ({ roles: t.plan.roles, starter: t.starter })), home, opening)
  period.offside = offside
  period.endTick = game.halfSeconds * hz
  assert(period.players.some(p => p.id === id))
  const coaches = teams.map(t => makeCoach(t.plan))
  const brains = teams.map(({ roster }, team) => {
    const abilities = new Map(roster.map(p => [p.number, p]))
    const factory = (make, active) => make(team, home, pitch, coaches[team].plan, abilities,
      (v, i) => { if (v.self.id === id && (v.tick >= split) === active) observe?.(v, i) }, offside)
    const plain = factory(original.squadBrain, false), changed = factory(squadBrain, true)
    return () => {
      const old = plain(), next = changed()
      return sight => {
        if (sight.self.id !== id) return old(sight)
        const proposal = next(sight)
        return sight.tick < split ? old(sight) : proposal
      }
    }
  })
  const before = state => {
    if (state.tick % hz || state.pending || state.restart) return
    coaches.forEach((c, team) => c.observe(sideline(state, team, attacks(team, home), pitch, offside)))
  }
  yield* stream({ seed, seconds, brains, motor, period }, { before })
}

export function record(game, id, end, mode, split = 0) {
  const views = []
  const observe = view => { if (view.self.id === id) views[view.tick] = view }
  const samples = mode === 'focus' ? [...focus(game, id, split, end / hz, observe)]
    : [...(mode === 'stock' ? stock.match : match)(game, { seconds: end / hz, observe })]
  const i = samples[0].frame.players.findIndex(p => p.id === id)
  assert(i >= 0 && samples.length === end + 1)
  const frames = samples.map(({ frame }) => {
    const { tick, players, ball, intents } = frame, p = players[i], eye = views[tick]
    assert.equal(eye.self.id, p.id)
    const nearest = players.filter(q => q.team !== p.team).sort((a, b) => distance(p, a) - distance(p, b))[0]
    return { tick, time: tick / hz, player: id, position: xy(p), velocity: [p.vx, p.vy], speed: p.speed,
      facing: p.facing, gaze: eye.gaze, ball: [ball.x, ball.y, ball.z], seenBall: eye.ball ?? null,
      nearestRival: { id: nearest.id, gap: distance(p, nearest) }, control: frame.control ?? null,
      request: intents[i] }
  })
  return { frames, samples }
}

export function anchor(frames) {
  const start = frames[0].tick
  const p = t => frames[t - start].position
  const vector = (a, b) => [p(b)[0] - p(a)[0], p(b)[1] - p(a)[1]]
  const u = vector(180, 200), v = vector(200, 220)
  const length = [Math.hypot(...u), Math.hypot(...v)]
  const turn = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (length[0] * length[1])))) * 180 / Math.PI
  const window = frames.slice(180 - start, 221 - start)
  const slow = window.reduce((a, b) => a.speed < b.speed ? a : b)
  const cover = window.find(f => f.request.action === 'cover')
  return { metres: length, turn, minSpeed: slow.speed, at: slow.tick, cover: cover?.tick,
    vx208: frames[208 - start].velocity[0], targets: [184, 192].map(t => xy(frames[t - start].request.target)) }
}

function contact(e) {
  if (e.decisionTick === undefined) return e
  // At an exact substep boundary the recorded time cannot resolve which
  // adjacent step reported contact. Keep the raw clock and mark those cases.
  const step = (e.time * hz - e.decisionTick) * substeps
  const boundary = Math.abs(step - Math.round(step)) < 1e-8
  const index = Math.max(0, Math.min(substeps - 1, Math.floor(step)))
  return { ...e, substep: index, fraction: Math.max(0, Math.min(1, step - index)), boundary }
}

export function compare(game, id, start, end, split) {
  const a = record(game, id, end, 'stock')
  const b = record(game, id, end, 'focus', split)
  const c = record(game, id, end, 'candidate')
  for (let t = 0; t <= split; t++) {
    const expected = a.samples[t], actual = b.samples[t]
    assert.deepEqual(actual.events, expected.events)
    if (t < split) assert.deepEqual(actual.frame, expected.frame)
    else {
      assert.deepEqual(actual.frame.players, expected.frame.players)
      assert.deepEqual(actual.frame.ball, expected.frame.ball)
      assert.deepEqual(actual.frame.boots, expected.frame.boots)
    }
  }
  const clip = r => ({ frames: r.frames.slice(start),
    events: r.samples.flatMap(s => s.events).filter(e => e.time >= start / hz).map(contact) })
  return {
    seed: game.seed, player: id, start, end, split, hz, substeps, units: 'metres, seconds, radians',
    stock: clip(a), focus: clip(b), candidate: clip(c),
  }
}

if (import.meta.main) {
  const trace = compare(reference(83167), 'home-2', 180, 220, 180)
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(trace) + '\n')
  for (const mode of ['stock', 'focus', 'candidate']) {
    const rows = trace[mode].frames
    console.log(mode, JSON.stringify(anchor(rows)))
  }
}
