import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { panel, summary, type Report } from '../bench.ts'
import { score } from '../danger.ts'
import { seconds } from '../motion.ts'
import { digest, record, reference } from './game.ts'
import { checkpoints } from './motor.ts'
import { opportunities } from './opportunity.ts'
import { branch, prefixes } from './free.ts'
import { probe, protect, type Phase } from './response.ts'

const fingerprint = (paths: string[]) => {
  const h = createHash('sha256')
  for (const path of paths) h.update(readFileSync(new URL(path + '.ts', import.meta.url)))
  return h.digest('hex')
}
export const original = fingerprint(['../bench', '../danger', '../motion', '../passage'])
assert.equal(original, '6d3ad9e96fb0747baccbd3383d72a6adfac8c5ca59fc161bc428a723e3ad0152', 'Original diagnostic changed')
export const version = fingerprint(['game', 'motor', 'opportunity', 'response', 'free', 'study', 'compare', 'controls', 'cover'])

export function fixtures(split: string) {
  if (split === 'development') return panel(split)
  assert(split === 'compact' || split === 'advanced', 'Use development, compact or advanced')
  // Team 8 challenge only. Copy the old fixture convention, not its seeds.
  return [9858200, 9858201, 9858202, 9858203].flatMap(seed => ([1, -1] as const).map(direction => {
    const f = reference(seed)
    f.homeDirection = direction
    Object.assign(f.teams[1].plan, split === 'compact' ? { line: -3, press: .4 } : { line: 5, press: .95 })
    return { f, seed, direction, opponent: split, key: [split, seed, direction].join('/'), input: digest(f) }
  }))
}
type FixtureRow = ReturnType<typeof fixtures>[number]

export function measure({ f, ...id }: FixtureRow) {
  const tape = record(f), { frames, events } = tape
  const outfield = frames[0].players.filter(p => !p.keeper)
  const tracks = frames.map(frame => ({ time: frame.tick / 20, live: !frame.restart, period: 1,
    ball: frame.ball, players: frame.players.filter(p => !p.keeper) }))
  const old = score({ frames, events, tracks, outfield, ages: [], digest: tape.digest })
  const cases = opportunities(tape)
  assert.deepEqual(cases.filter(o => o.rank === 1).map(o => o.old), old.responses)
  const ticks = new Set(cases.flatMap(o => [o.early, o.cue, o.roll]).filter(t => t !== null))
  const states = checkpoints(tape, ticks), history = prefixes(tape, ticks)
  const responses = cases.map(o => {
    const check = (phase: Phase, t: number | null, end: number) => t === null ? null :
      probe(tape, o, phase, t, end, states.get(t)!, history.get(t)!)
    const early = check('early', o.early, o.old.tick - 1)
    const confirmed = check('confirmed', o.cue, o.end)
    const pass = check('pass', o.roll, o.passEnd)
    return {
      id: o.id, rank: o.rank, winner: o.winner, previous: o.old.previous, loss: o.old.loss,
      tick: o.old.tick, initial: o.initial, atLoss: o.atLoss, missing: o.missing, earlyOngoing: o.ongoing,
      reason: o.reason, end: o.end, change: o.change, strike: o.pass, next: o.next,
      runnerTouch: o.runnerTouch, stop: o.stop, early, confirmed, pass, required: protect(o, confirmed)
    }
  })
  return { ...id, digest: tape.digest, old, responses }
}
export type Row = ReturnType<typeof measure>
export type Incident = Row['responses'][number]
export function counts(rows: Row[], rank: number, phase: Phase) {
  const incidents = rows.flatMap(r => r.responses.filter(x => x.rank === rank && (phase !== 'pass' || x.strike)))
  const views = incidents.map(i => i[phase]).filter(v => v !== null)
  const count = (when: (x: typeof views[number]) => boolean) => views.filter(when).length
  const numbers = (labels: string[]) => Object.fromEntries([...new Set(labels)].map(k => [k, labels.filter(x => x === k).length]))
  return {
    opportunities: incidents.length, seen: views.length, missing: incidents.length - views.length,
    missingReasons: numbers(incidents.filter(i => !i[phase]).map(i => phase === 'confirmed' ? i.missing! :
      phase === 'pass' ? 'no fresh measured release' : 'no qualifying pre-loss sight')),
    status: numbers(views.map(x => x.status)), complete: count(v => v.complete),
    active: count(v => v.activeRequest !== null), issued: count(v => v.issued), physical: count(v => v.physical),
    facing: count(v => v.facingThreat), travelling: count(v => !!v.travellingToward),
    availableLanes: count(v => !!v.outlet), alreadyScreening: count(v => v.alreadyScreening),
    closerThanControls: count(v => v.closing), newScreens: count(v => v.screening),
    cueHelpedClose: count(v => v.cueClosing), cueHelpedScreen: count(v => v.cueScreening),
    cueHurtDistance: count(v => v.complete && !v.interaction && v.isolated && v.issued &&
      v.closed.omitted !== null && v.closed.omitted <= -.02),
    affiliationChanges: count(v => !!v.affiliation && v.affiliation.request !== null),
    affiliationBetter: count(v => !!v.affiliation && v.affiliation.request !== null &&
      v.affiliation.body !== null && !v.affiliation.affected && v.complete &&
      ((v.closing && v.affiliation.distanceGain >= .02) || (v.screening && (v.affiliation.laneGain ?? 0) >= .02))),
    carrierOmissions: count(v => !!v.rivalTest?.isolated), carrierChanges: count(v =>
      !!v.rivalTest?.isolated && v.rivalTest.changedAt !== null)
  }
}

export function legacy(rows: Row[], split: string): Report {
  return { split, version: original, seconds,
    rows: rows.map(({ responses: _, old, ...data }) => ({ ...data, ...old })) }
}

export function collect(split: string) {
  const rows = fixtures(split).map(measure)
  const stats = ([1, 2] as const).map(rank => ({
    rank, early: counts(rows, rank, 'early'), confirmed: counts(rows, rank, 'confirmed'), pass: counts(rows, rank, 'pass')
  }))
  return { version, original, split, seconds, summary: summary(legacy(rows, split).rows),
    required: rows.reduce((n, r) => n + r.responses.filter(i => i.required).length, 0), stats, rows }
}
export type Study = ReturnType<typeof collect>

// The same primary runner and first eligible clear sight, including misses.
// A separate predeclared challenge on each end is a feedback check only.
export function free(split: string) {
  return fixtures(split).map(({ f, key, input }) => {
    const tape = record(f)
    const first = opportunities(tape).find(o => o.rank === 1 && o.initial > 5 && o.initial <= 23 &&
      o.cue !== null && o.cue < o.end && o.reading.intents[o.cue - 1].swing === 0)
    const details = first ? (['hold', 'miss'] as const).map(arm =>
      branch(tape, first.loss, first.index, first.reading.beliefs[first.cue!], arm)) : null
    return { key, input, digest: tape.digest, details }
  })
}
