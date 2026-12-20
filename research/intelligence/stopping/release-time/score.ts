import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../src/types.ts'
import { range } from '../../outlet/outlet.ts'
import { epsilon } from '../../../small-match/evaluation/events.ts'
import type { opening } from './replay.ts'

type Opening = ReturnType<typeof opening>
type Request = Opening['games'][number]['rows'][number]
type Condition = { metres: number, pressure: number }
type Reading = Pick<Request, 'choice' | 'tick' | 'estimated' | 'revised' | 'plant'> & { contact: { time: number } | null }

export const subsets = {
  all: () => true,
  short: (v: Condition) => v.metres <= range,
  pressured: (v: Condition) => v.pressure > 0,
  shortPressured: (v: Condition) => v.metres <= range && v.pressure > 0,
  longPressured: (v: Condition) => v.metres > range && v.pressure > 0,
}

function mean(values: number[]) {
  return values.reduce((a, b) => a + b, 0) / values.length
}

function ms(values: number[]) {
  return values.length ? 1000 * mean(values) : null
}

export function durations(rows: Reading[]) {
  const plants = rows.filter(r => r.plant !== null)
  const strikes = rows.filter(r => r.contact)
  const both = strikes.filter(r => r.plant !== null)
  return { cases: rows.length, planted: plants.length, struck: strikes.length, both: both.length,
    approachMs: ms(rows.map(r => (r.tick - r.choice) / TICK_HZ)),
    estimatedMs: ms(rows.map(r => r.estimated)), revisedMs: ms(rows.map(r => r.revised)),
    plantMs: ms(plants.map(r => r.plant! - r.tick / TICK_HZ)),
    strikeMs: ms(strikes.map(r => r.contact!.time - r.tick / TICK_HZ)),
    releaseMs: ms(strikes.map(r => r.contact!.time - r.choice / TICK_HZ)),
    afterPlantMs: ms(both.map(r => r.contact!.time - r.plant!)) }
}

export function errors(cases: { actual: number, predicted: number }[]) {
  if (!cases.length) return null
  for (const { actual, predicted } of cases)
    assert(Number.isFinite(actual) && actual >= 0 && Number.isFinite(predicted) && predicted > 0)
  const delta = cases.map(c => c.predicted - c.actual)
  return { signed: 1000 * mean(delta), absolute: 1000 * mean(delta.map(Math.abs)),
    fixed: 1000 * mean(cases.map(c => Math.abs(.25 - c.actual))),
    earlier: delta.filter(x => x > epsilon).length, later: delta.filter(x => x < -epsilon).length }
}

function compare(groups: Request[][], start: 'choice' | 'tick') {
  const include = (r: Request) => start === 'choice' ? r.clean : r.requestClean
  const rows = groups.flat().filter(include)
  const covered = groups.filter(g => g.some(include)).length
  const data = rows.map(r => {
    const stroke = r.contact!.stroke!
    return { actual: r.contact!.time - r[start] / TICK_HZ,
      predicted: start === 'choice' ? r.estimated : r.revised, partial: stroke.swing < r.swing - 1e-6 }
  })
  return { covered, cases: data.length, partial: data.filter(x => x.partial).length,
    errors: errors(data), partialErrors: errors(data.filter(x => x.partial)),
    fullErrors: errors(data.filter(x => !x.partial)),
    elapsed: durations(rows), windupMs: ms(rows.map(r => r.windup)) }
}

function describe(groups: Request[][]) {
  const rows = groups.flat()
  const stops: Record<string, number> = {}
  for (const r of rows) stops[r.stop] = (stops[r.stop] ?? 0) + 1
  const passes = rows.filter(r => r.contact)
  assert.equal(passes.length, stops.pass ?? 0)
  return { requests: rows.length, stops, firstTouch: rows.filter(r => r.first?.kind === 'touch').length,
    repeated: rows.filter(r => !r.initial).length, staleChoice: rows.filter(r => r.age > 0).length,
    interrupted: rows.filter(r => r.interrupted).length,
    absentStroke: passes.filter(r => !r.contact!.stroke).length,
    joint: passes.filter(r => r.contact!.joint).length, whistle: passes.filter(r => r.contact!.whistle).length,
    frame: passes.filter(r => r.contact!.frame).length, released: passes.filter(r => !r.contact!.held).length,
    hits: durations(passes), misses: durations(rows.filter(r => !r.contact)),
    choice: compare(groups, 'choice'), request: compare(groups, 'tick') }
}

function condition(games: Opening['games'][], keep: (value: Condition) => boolean) {
  const choices = games.flatMap(group => group.flatMap(g => g.choices.filter(keep)))
  const sent = choices.filter(c => c.request !== null)
  // Pressure and intended distance can change before the swing. Classify
  // each group at its own start. These are separate denominators.
  const attempts = { choices: choices.length, sent: sent.length, noRequest: choices.length - sent.length,
    excluded: sent.filter(c => !c.eligible).length,
    approachMs: ms(sent.map(c => (c.request! - c.tick) / TICK_HZ)) }
  return { attempts, ...describe(games.map(group => group.flatMap(g => g.rows.filter(keep)))) }
}

export function summarize(values: Opening[]) {
  assert.equal(new Set(values.map(v => v.seed)).size, values.length)
  for (const o of values) {
    assert.deepEqual(o.games.map(g => [g.press, g.team]), [[.64, 0], [.64, 1], [.86, 0], [.86, 1]])
    assert.equal(new Set(o.games.map(g => g.kickoff)).size, 1)
  }
  const games = values.flatMap(o => o.games)
  const press = Object.fromEntries([.64, .86].map(level => {
    const pairs = values.map(o => o.games.filter(g => g.press === level))
    return [level, Object.fromEntries(Object.entries(subsets).map(([key, keep]) => [key, condition(pairs, keep)]))]
  }))
  const counts = (key: 'strikes' | 'matched' | 'strokes' | 'frames' | 'changes') =>
    games.reduce((n, g) => n + g[key], 0)
  return { seeds: values.map(o => o.seed), games: games.length, frames: counts('frames'), changes: counts('changes'),
    strikes: counts('strikes'), matched: counts('matched'), strokes: counts('strokes'), press }
}
