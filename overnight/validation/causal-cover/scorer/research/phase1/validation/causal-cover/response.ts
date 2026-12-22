import assert from 'node:assert/strict'
import type { Point, Runner } from '../../../../src/small-match/model.ts'
import type { Legs } from '../../../../src/small-match/movement.ts'
import { gap } from '../motion.ts'
import { contrast, digest, movement, read, type Tape } from './game.ts'
import { controls, downstream, type Step } from './motor.ts'
import { heading, laneGap, outlet, type Opportunity } from './opportunity.ts'

type Aim = (p: Point) => number | null
export function benefit(step: Step, origin: Runner, distance: Aim) {
  const { actual, arms } = step
  const d = distance(actual)
  function difference(p: Point) {
    const other = distance(p)
    return d === null || other === null ? null : other - d
  }
  const held = difference(arms.held), stopped = difference(arms.stopped)
  const fixed = difference(origin), omitted = difference(arms.omitted)
  return { distance: d, held, stopped, fixed, omitted,
    improved: [held, stopped, fixed].every(x => x !== null && x >= .10),
    helped: omitted !== null && omitted >= .02 }
}

export type Evidence = {
  isolated: boolean, pairedRequest: number | null, activeRequest: number | null,
  body: number | null, complete: boolean, interaction: boolean,
  changedFromPrior: boolean, closed: ReturnType<typeof benefit>,
  lane: ReturnType<typeof benefit> | null, alreadyScreening: boolean
}

// "Useful vs hold" describes the requested run. The effect of one update
// additionally needs a difference versus exactly that omission, in the
// appropriate direction. A different path alone does not meet that test.
export function assess(e: Evidence) {
  const clean = e.complete && !e.interaction
  const active = clean && e.changedFromPrior
  const closing = active && e.closed.improved
  const screening = active && !e.alreadyScreening && !!e.lane?.improved &&
    e.lane.distance !== null && e.lane.distance <= .55
  const issued = e.isolated && e.pairedRequest !== null
  const physical = issued && e.body !== null && e.body > e.pairedRequest!
  const helped = physical && e.activeRequest !== null && e.body! > e.activeRequest
  const cueClosing = closing && helped && e.closed.helped
  const cueScreening = screening && helped && !!e.lane?.helped
  const status = !e.isolated ? 'unmatched sight' : !e.complete ? 'censored' : e.interaction ? 'interaction' :
    !issued ? 'no measured request' : !physical ? 'request only' :
    cueClosing && cueScreening ? 'both' : cueClosing ? 'closer' : cueScreening ? 'screen' : 'body only'
  return { status, issued, physical, closing, screening, cueClosing, cueScreening }
}

export type Phase = 'early' | 'confirmed' | 'pass'
export function probe(tape: Tape, o: Opportunity, phase: Phase, start: number, stop: number,
  legs: Legs, prefix: string) {
  const { index, reading, winner } = o
  const { frames } = tape, view = reading.beliefs[start]
  const origin = view.self, incoming = reading.intents[start - 1]
  const end = Math.min(start + 10, stop), until = Math.min(start + 2, end - 1)
  const last = Math.max(until, start)
  const loss = phase !== 'pass'
  const point = loss ? outlet(view, winner, o.sign) : null
  const outletIndex = point ? frames[start].players.findIndex(p => p.id === point.id) : -1
  const masked = contrast(tape, index, reading, start, 'ball', last)
  const rival = loss ? contrast(tape, index, reading, start, winner, last) : null
  // Synthetic sensitivity to ownership, at identical observed geometry.
  // This is separate from the natural opportunity and the ball omission.
  const shirt = loss ? read(tape, index, last, { tick: start, hide: winner, affiliation: true }) : null
  if (shirt) {
    const expected = structuredClone(view)
    expected.others.find(p => p.id === winner)!.team = view.self.team
    assert.deepEqual(shirt.beliefs[start], expected, 'Affiliation affected another observation')
  }
  const issued = masked.changes.map(d => {
    const intent = reading.intents[d.tick], p = reading.beliefs[d.tick].self
    const prior = movement(intent, incoming)
    return { ...d, priorMetres: prior.metres, priorRadians: prior.radians, priorChanged: prior.changed,
      active: gap(p, intent.target) >= .1, applied: d.tick <= until }
  })
  const any = issued.find(d => d.applied && d.changed)
  const revision = issued.find(d => d.applied && d.priorChanged && d.active)
  const paired = issued.find(d => d.applied && d.changed && d.priorChanged && d.active)
  const entryEnd = phase === 'confirmed' && o.rank === 1 ? stop : end
  const arms = controls(incoming, masked.masked.intents, until)
  const track = downstream(tape, index, start, entryEnd, legs, shirt ? {
    ...arms, affiliation: controls(incoming, shirt.intents, until).omitted
  } : arms)
  const path = track.slice(0, end - start + 1)
  const final = path.at(-1)!, target = frames[end], receiver = target.players[outletIndex]
  const closed = benefit(final, origin, p => gap(p, target.ball))
  const lane = receiver ? benefit(final, origin, p => laneGap(p, target.ball, receiver)) : null
  const body = path.find(p => gap(p.actual, p.arms.omitted) >= .02)?.tick ?? null
  const kinematics = path.map(({ actual: a, arms: { omitted: b }, tick }) => {
    const delta = a.facing - b.facing
    return { tick, position: gap(a, b), velocity: Math.hypot(a.vx - b.vx, a.vy - b.vy),
      facing: Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) }
  })
  const peak = {
    position: Math.max(...kinematics.map(s => s.position)),
    velocity: Math.max(...kinematics.map(s => s.velocity)),
    facing: Math.max(...kinematics.map(s => s.facing))
  }
  const priorBody = path.find(p => gap(p.actual, p.arms.held) >= .02)?.tick ?? null
  const alreadyScreening = !!point && point.distance <= .55
  const evidence = {
    isolated: masked.isolated, pairedRequest: any?.tick ?? null, activeRequest: paired?.tick ?? null,
    body, complete: end - start === 10, interaction: Object.keys(final.affected).some(k => k !== 'affiliation'),
    changedFromPrior: !!revision, closed, lane, alreadyScreening
  }
  const result = assess(evidence)
  if (result.status === 'request only' && body !== null) result.status = 'unordered movement'
  if (result.status === 'request only' && (peak.velocity >= .10 || peak.facing >= .05))
    result.status = 'velocity or facing only'
  const asAlly = final.arms.affiliation
  const alternateGap = asAlly && receiver && laneGap(asAlly, target.ball, receiver)
  const affiliation = shirt && {
    request: issued.find(d => d.applied && movement(reading.intents[d.tick], shirt.intents[d.tick]).changed)?.tick ?? null,
    body: path.find(p => gap(p.actual, p.arms.affiliation) >= .02)?.tick ?? null,
    affected: final.affected.actual !== undefined || final.affected.affiliation !== undefined,
    distanceGain: gap(asAlly, target.ball) - closed.distance!,
    laneGain: alternateGap == null || lane?.distance == null ? null : alternateGap - lane.distance
  }
  const angles = heading(origin, view.ball!)
  const key = digest([prefix, o.id, phase, start, o.rank, winner, o.loss.previous, o.loss.gain,
    view, incoming, [...legs], point, loss ? null : o.pass])
  const entry = (arm?: string) => track.find(p => gap(arm ? p.arms[arm] : p.actual, frames[p.tick].ball) <= 5)?.tick ?? null
  return { key, start, end, until, ...result, ...evidence, prefix, view: digest(view),
    seen: view.ball, rival: view.others.find(p => p.id === (loss ? winner : o.pass?.player)) ?? null,
    runner: origin, boot: frames[start].boots[index], gait: legs.get(o.id), gaze: view.gaze,
    ...angles, initial: gap(origin, view.ball!), outlet: point, incoming, requestTrace: issued,
    request: reading.intents[start], maskedRequest: masked.masked.intents[start],
    maskedAge: masked.maskedAge, affiliation, rivalTest: rival && { isolated: rival.isolated,
      maskedAge: rival.maskedAge, changedAt: rival.changes.find(d => d.tick <= until && d.changed)?.tick ?? null },
    revision: revision?.tick ?? null, priorBody, peak,
    separation: gap(final.actual, final.arms.omitted), priorSeparation: gap(final.actual, final.arms.held),
    affected: final.affected, actual: final.actual, held: final.arms.held, omitted: final.arms.omitted,
    stopped: final.arms.stopped, ball: target.ball, entryEnd, laterInteractions: track.at(-1)!.affected,
    entries: { actual: entry(), held: entry('held'), stopped: entry('stopped'), omitted: entry('omitted') } }
}

export type Probe = ReturnType<typeof probe>

export function precedes(revision: number | null, body: number | null, entry: number) {
  return revision !== null && body !== null && revision < body && body <= entry
}

export function protect(o: Opportunity, current: Probe | null) {
  const { old } = o
  if (o.rank !== 1 || !current || !current.closing || current.initial <= 5 ||
      old.entered === null || (old.gainMetres ?? 0) <= 0 || old.entered <= current.start ||
      old.entered > o.end || old.entered > current.entryEnd || current.entries.actual !== old.entered ||
      !precedes(current.revision, current.priorBody, old.entered)) return false
  if (['actual','held'].some(name => (current.laterInteractions[name] ?? Infinity) <= old.entered! * 6)) return false
  return current.entries.held === null || old.entered < current.entries.held
}
