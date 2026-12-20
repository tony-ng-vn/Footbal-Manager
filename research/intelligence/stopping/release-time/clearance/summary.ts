import assert from 'node:assert/strict'
import { subsets } from '../score.ts'
import { clearance } from '../../motion-window/forecast.ts'
import type { Reading } from './record.ts'

type Entry = { seed: number, press: number } & Reading
type Score = NonNullable<Reading['score']>
type Forecast = Omit<Score['estimate'], 'points'>

function mean(values: number[]) {
  return values.length ? values.reduce((n, v) => n + v, 0) / values.length : null
}

export function pairedErrors(rows: Pick<Forecast, 'late' | 'combined' | 'actual'>[]) {
  const absolute = (field: 'late' | 'combined') =>
    rows.map(r => 100 * Math.abs(r[field] - r.actual))
  const recent = absolute('late'), combined = absolute('combined')
  const delta = combined.map((v, i) => v - recent[i])
  const smaller = delta.filter(d => d < -1e-9).length
  const larger = delta.filter(d => d > 1e-9).length
  return { recent: mean(recent), combined: mean(combined), change: mean(delta),
    smaller, larger, tied: rows.length - smaller - larger }
}

export function errors(rows: Forecast[]) {
  const { recent, combined, ...rest } = pairedErrors(rows)
  const absolute = (field: 'early' | 'still') => mean(rows.map(r => 100 * Math.abs(r[field] - r.actual)))
  return { recent, combined, older: absolute('early'), still: absolute('still'), ...rest }
}

function group(entries: Entry[]) {
  const rows = entries.flatMap(r => r.score ? [{ ...r, score: r.score }] : [])
  const observed = rows.map(r => r.score.estimate)
  assert(rows.every(r => r.requestClean && r.lane && r.delay !== null))
  const contact = entries.filter(r => r.delay !== null)
  const clean = contact.filter(r => r.requestClean)
  return { requests: entries.length, noStrike: entries.length - contact.length,
    excludedStrike: contact.length - clean.length, noPair: clean.length - rows.length,
    scored: rows.length, seeds: new Set(rows.map(r => r.seed)).size,
    revisedMs: mean(rows.map(r => 1000 * r.revised)), observedMs: mean(rows.map(r => 1000 * r.delay!)),
    estimated: errors(observed), fixed: errors(rows.map(r => r.score.fixed)),
    hindsight: errors(rows.map(r => r.score.hindsight)) }
}

export function summarize(entries: Entry[], seeds: number[]) {
  const near = ({ lane }: Reading) => lane && clearance(lane.from, lane.to, lane.recent) <= 4
  const pressures = [.64, .86].map(press => {
    const rows = entries.filter(r => r.press === press)
    return { press, all: group(rows), pressured: group(rows.filter(subsets.pressured)),
      shortPressured: group(rows.filter(subsets.shortPressured)), near: group(rows.filter(near)),
      uninterrupted: group(rows.filter(r => r.clean)),
      openings: seeds.map(seed => ({ seed, ...group(rows.filter(r => r.seed === seed)) })) }
  })
  return { all: group(entries), pressures }
}
