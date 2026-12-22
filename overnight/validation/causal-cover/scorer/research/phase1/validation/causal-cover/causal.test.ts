import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Runner } from '../../../../src/small-match/model.ts'
import { cover } from '../danger.ts'
import { gap } from '../motion.ts'
import { negatives } from './controls.ts'
import { timing } from './compare.ts'
import { motor, movement, omit, record, reference, squadBrain, stand } from './game.ts'
import { checkpoints } from './motor.ts'
import { followUp, prefixes } from './free.ts'
import { heading, joint, laneGap, opportunities, outlet } from './opportunity.ts'
import { assess, benefit, precedes, probe } from './response.ts'
import { fixtures } from './study.ts'

test('a frozen support path survives the old timing test even with a press label', () => {
  const arms = negatives()
  const [stock, held, renamed, stopped, missed] = arms
  assert.equal(stock.key, 'reference/2201/1')
  assert.equal(stock.id, 'home-6')
  assert.equal(stock.cue, 482)
  assert.deepEqual(arms.map(a => a.entry.entered), [485, 487, 487, 533, 485])
  assert.deepEqual(arms.map(a => a.legacyPass), [true, true, true, false, true])
  assert.deepEqual(arms.map(a => a.retained), [true, false, false, false, null])
  assert.equal(held.computed.action, 'press')
  assert.equal(held.sent.action, 'support')
  assert.equal(renamed.sent.action, 'press')
  assert.deepEqual(held.effect?.actual, renamed.effect?.actual)
  assert(!stopped.effect?.issued && !held.effect?.issued && !renamed.effect?.issued)
  const v = stock.effect!
  assert(v.closing && !v.cueClosing && v.closed.held! > 1 && v.closed.omitted! < 0)
  assert(v.rivalTest?.isolated && v.rivalTest.changedAt === null)
  assert(v.affiliation && v.affiliation.distanceGain > .1)
  assert.equal(v.body, 484)
  assert.equal(v.entries.stopped, 498)
  assert(v.laterInteractions.stopped <= 498 * 6)
  assert.equal(missed.ageAtCue, .4)
  assert.equal(missed.effect?.start, 483)
})

test('a real pass starts a different decision window and a request can have no measurable movement', () => {
  const tape = record(reference(2205)), list = opportunities(tape)
  const still = list.find(o => o.id === 'home-6' && o.old.tick === 743)!
  const receiver = list.find(o => o.id === 'away-10' && o.old.tick === 1177)!
  const ticks = new Set([still.cue!, receiver.roll!])
  const states = checkpoints(tape, ticks), history = prefixes(tape, ticks)
  const decision = probe(tape, still, 'confirmed', still.cue!, still.end,
    states.get(still.cue!)!, history.get(still.cue!)!)
  assert.equal(decision.status, 'request only')
  assert(decision.issued && !decision.physical && !decision.cueClosing)
  assert.equal(receiver.pass?.kind, 'strike')
  assert.equal(receiver.pass?.action, 'pass')
  assert.equal(receiver.roll, 1183)
  assert(receiver.end < receiver.roll!)
  const changed = probe(tape, receiver, 'pass', receiver.roll!, receiver.passEnd,
    states.get(receiver.roll!)!, history.get(receiver.roll!)!)
  assert(changed.issued && changed.physical && changed.requestTrace[0].changed)
  assert.equal(changed.outlet, null)
  assert(changed.closed.distance! > changed.initial) // The ball is still escaping.
})

test('coincidental entry and inherited travel have no incremental benefit', () => {
  const p: Runner = { id: 'next', number: 6, team: 0, keeper: false, x: 5.4, y: 0, vx: -2, vy: 0, facing: 0 }
  const ball = { x: 0, y: 0 }, q = { ...p, x: 4.9 }
  const loss = { previous: { player: 'lost', team: 0 as const, time: 0 },
    gain: { player: 'won', team: 1 as const, time: .05 }, stop: Infinity }
  const old = cover([{ tick: 0, ball, players: [p] }, { tick: 1, ball: { x: .4, y: 0 },
    players: [{ ...p, x: 5.3 }] }], loss)
  assert(old.gainMetres! > 0 && old.entered === 1)
  assert(heading(p, ball).travellingToward && !heading(p, ball).facingThreat)
  const retreat = { ...p, facing: Math.PI, vx: 2 }
  assert(heading(retreat, ball).facingThreat && !heading(retreat, ball).travellingToward)
  const step = { actual: q, tick: 5, affected: {}, arms: { held: q, stopped: p, omitted: q } }
  const closed = benefit(step, p, x => gap(x, ball))
  assert.equal(closed.held, 0)
  assert(!closed.improved && !closed.helped)
  const evidence = { isolated: true, pairedRequest: 1, activeRequest: 1, body: 2,
    complete: true, interaction: false, changedFromPrior: true, closed, lane: null, alreadyScreening: false }
  assert(!assess(evidence).cueClosing)
  assert.equal(assess({ ...evidence, complete: false }).status, 'censored')
  assert.equal(assess({ ...evidence, interaction: true }).status, 'interaction')
  assert.equal(assess({ ...evidence, isolated: false }).status, 'unmatched sight')
})

// A controlled observation with a covering teammate and a first presser.
// Only this defender moves. It is a test of the instrument, not a match.
function screen(sign: 1 | -1, offset: number) {
  const f = reference(), side = f.teams[0]
  function player(team: 0 | 1, number: number, x: number, y: number): Runner {
    return { team, number, id: (team ? 'away-' : 'home-') + number, keeper: false,
      x: sign * x, y: sign * y, vx: 0, vy: 0, facing: -sign * Math.PI / 2 }
  }
  const p = player(0, 6, -6, offset), carrier = player(1, 7, .35, .45), receiver = player(1, 9, -12, 0)
  const others = [carrier, receiver, player(0, 4, -9, -3), player(0, 8, -1, -1.6)]
  const ball = { x: 0, y: 0, vx: 0, vy: 0 }, before = stand(p)
  const views: Belief[] = [], missed: Belief[] = []
  const brain = (log: Belief[]) => squadBrain(0, sign, f.pitch, side.plan, new Map(side.roster.map(r => [r.number, r])),
    v => log.push(v))()
  const decide = brain(views), blind = brain(missed)
  const actual = { ...p }, other = { ...p }, move = motor(), alternate = motor()
  let body = null, pairedRequest = null, activeRequest = null, revised = false
  for (let tick = 1; tick <= 10; tick++) {
    const scene = { tick, self: { ...actual }, others, ball, justTouched: false }
    const a = decide(scene), b = blind(omit(scene, { tick: 1, hide: 'ball' }))
    if (tick <= 3) {
      const active = movement(a, before).changed && gap(a.target, actual) >= .1
      revised ||= active
      if (movement(a, b).changed) {
        pairedRequest ??= tick
        if (active) activeRequest ??= tick
      }
    }
    for (let k = 0; k < 6; k++) {
      move([actual], [a], f.pitch)
      alternate([other], [tick <= 3 ? b : a], f.pitch)
    }
    if (gap(actual, other) >= .02) body ??= tick + 1
    assert(gap(actual, ball) > 5)
  }
  const point = outlet(views[0], carrier.id, sign)!
  assert.equal(point.id, receiver.id)
  assert(joint(views[0], carrier.id) && !joint(missed[0], carrier.id) && !missed[0].ball)
  const step = { tick: 11, actual, affected: {}, arms: { held: p, stopped: p, omitted: other } }
  return assess({ isolated: true, pairedRequest, activeRequest, body, complete: true, interaction: false,
    changedFromPrior: revised, alreadyScreening: point.distance <= .55,
    closed: benefit(step, p, q => gap(q, ball)), lane: benefit(step, p, q => laneGap(q, ball, receiver)) })
}

test('a new screen can help outside 5 m on either end without turning into a pursuit rule', () => {
  for (const sign of [1, -1] as const) {
    const lateral = screen(sign, .9)
    assert(lateral.cueScreening && !lateral.closing)
    assert(!screen(sign, .35).screening)
    const smaller = screen(sign, .75)
    assert(smaller.screening && !smaller.cueScreening)
    assert(!screen(sign, 1.05).screening)
  }
  assert.equal(laneGap({ x: 12, y: 0 }, { x: 0, y: 0 }, { x: 11, y: 0 }), null)
})

test('a fractional deadline needs proof of follow-up without credit for a late entry', () => {
  const loss = { previous: { player: 'old', team: 0 as const, time: 0 },
    gain: { player: 'new', team: 1 as const, time: .025 }, stop: Infinity }
  const clock = followUp(loss.gain.time, 1200)
  assert.deepEqual(clock, { end: 3.025, last: 61, sample: 60 })
  assert.deepEqual(followUp(.05, 1200), { end: 3.05, last: 61, sample: 61 })
  assert.deepEqual(followUp(.025, 60), { end: 3, last: 60, sample: 60 })
  const frames = Array.from({ length: clock.last + 1 }, (_, tick) => ({
    tick, ball: { x: 0, y: 0 },
    players: [{ id: 'next', team: 0 as const, keeper: false, x: tick <= clock.sample ? 6 : 4, y: 0 }]
  }))
  assert.equal(cover(frames.slice(0, -1), loss).status, 'censored')
  assert.equal(cover(frames, loss).status, 'miss')
  assert.equal(cover(frames, { ...loss, stop: 3.012 }).status, 'censored')
  assert.equal(cover(frames, { ...loss, stop: 3.03 }).status, 'miss')
  assert.equal(cover(frames, { ...loss, gain: { ...loss.gain, time: .05 } }).entered, 61)
})

test('only four ticks of matched delay are safe and missing events cannot win', () => {
  assert(precedes(482, 484, 485))
  assert(!precedes(485, 486, 485))
  assert(!precedes(482, 486, 485))
  assert(!precedes(null, null, 485))
  assert(timing(485, 489).safe)
  assert(!timing(485, 490).safe)
  assert(!timing(485, null).safe)
  assert.throws(() => fixtures('final'))
  assert.equal(new Set(fixtures('compact').map(f => f.seed)).size, 4)
  assert.deepEqual(fixtures('compact').map(f => f.direction), [1, -1, 1, -1, 1, -1, 1, -1])
})
