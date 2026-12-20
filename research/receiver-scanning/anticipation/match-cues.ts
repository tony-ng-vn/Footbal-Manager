// Observer forecasts and post-match scoring are separate. No calls from gameplay.
import assert from 'node:assert/strict'
import type { Player } from '../../../src/types.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { watch } from '../../../src/small-match/index.ts'
import type { MatchEvent, Point } from '../../../src/small-match/model.ts'
import { bearing, deg, gap, wrap } from '../perception.ts'
import { interval } from '../stats.ts'

type Observer = Pick<Player, 'id' | 'team'>
type Sighting = Point & { age: number }
type Image = { self: Observer, ball?: Sighting, others: (Sighting & Observer & { facing: number })[] }
type Game = { frames: { ball: Point, beliefs: Image[] }[], events: MatchEvent[], frameHits?: { time: number }[] }

export function forecast({ self, others, ball }: Image) {
  const cues = new Map<string, { line: number, body: number }>()
  if (ball?.age === 0) {
    for (const p of others) {
      if (p.team !== self.team || p.age !== 0 || !gap(p, ball)) continue
      cues.set(p.id, { line: bearing(p, ball), body: p.facing })
    }
  }
  return { id: self.id, team: self.team, cues }
}

const counts = () => ({ passes: 0, seen: 0, line: 0, body: 0, lineTight: 0, bodyTight: 0 })
type Counts = ReturnType<typeof counts>

// Only this evaluator can select the actual kicker and find the past tick.
// Compute all candidates for both teams first, even for a player off the ball.
export function score({ frames, events, frameHits }: Game, ms: 200 | 500) {
  const live = counts(), restart = counts()
  const excluded = { boundary: 0, interrupted: 0, short: 0 }
  let waiting = false, placed = -1, strikes = 0
  for (const [index, e] of events.entries()) {
    if (e.kind === 'restart') { waiting = true; placed = e.time }
    const fromRestart = waiting
    if (e.kind === 'strike' || e.kind === 'touch') waiting = false
    if (e.kind !== 'strike' || e.action !== 'pass') continue
    strikes++
    const tick = Math.floor(e.time * TICK_HZ)
    const start = tick - ms * TICK_HZ / 1000, end = tick + 2
    if (start < 0 || start / TICK_HZ < placed || end >= frames.length) { excluded.boundary++; continue }
    // The engine logs goal-frame impacts separately from player contacts.
    // Simultaneous contacts may precede or follow this strike in the log.
    const within = (c: { time: number }) => c.time >= e.time && c.time <= end / TICK_HZ
    const interrupted = frameHits?.some(within) ||
      events.some((c, i) => i !== index && within(c) && c.kind !== 'control')
    if (interrupted) { excluded.interrupted++; continue }
    const to = frames[end].ball
    if (gap(e.position, to) < .1) { excluded.short++; continue }
    const actual = bearing(e.position, to)
    const observers = frames[start].beliefs.map(forecast).filter(p => p.team === e.team && p.id !== e.player)
    assert.equal(observers.length, 2)
    const c = fromRestart ? restart : live
    c.passes++
    for (const observer of observers) {
      const estimate = observer.cues.get(e.player!)
      if (!estimate) continue
      c.seen++
      const line = Math.abs(wrap(estimate.line - actual)) / deg
      const body = Math.abs(wrap(estimate.body - actual)) / deg
      if (line <= 10) c.line++
      if (body <= 10) c.body++
      if (line <= 2) c.lineTight++
      if (body <= 2) c.bodyTight++
    }
  }
  return { strikes, excluded, live, restart }
}

// Linearize the pooled ratio. Each match contributes one influence value,
// including a zero residual from a match without qualifying observations.
export function ratio(pairs: [number, number][]) {
  const total = pairs.reduce((sum, row) => sum + row[1], 0)
  if (!total) return null
  const pooled = pairs.reduce((sum, row) => sum + row[0], 0) / total
  return interval(pairs.map(([x, n]) => pooled + (x - pooled * n) * pairs.length / total))
}

function aggregate(rows: Counts[]) {
  const sums = counts()
  for (const row of rows) {
    for (const key of Object.keys(sums) as (keyof Counts)[]) sums[key] += row[key]
  }
  return { sums, opportunities: 2 * sums.passes,
    coverage: ratio(rows.map(r => [r.seen, 2 * r.passes])),
    usableLine: ratio(rows.map(r => [r.line, 2 * r.passes])),
    usableBody: ratio(rows.map(r => [r.body, 2 * r.passes])),
    lineGivenSeen: ratio(rows.map(r => [r.line, r.seen])),
    bodyGivenSeen: ratio(rows.map(r => [r.body, r.seen])),
    bodyMinusLineGivenSeen: ratio(rows.map(r => [r.body - r.line, r.seen])) }
}

function summarize(rows: ReturnType<typeof score>[]) {
  const strikes = rows.reduce((s, r) => s + r.strikes, 0)
  const excluded = { boundary: 0, interrupted: 0, short: 0 }
  for (const r of rows) {
    for (const key of Object.keys(excluded) as (keyof typeof excluded)[]) excluded[key] += r.excluded[key]
  }
  const live = aggregate(rows.map(r => r.live)), restart = aggregate(rows.map(r => r.restart))
  assert.equal(strikes, live.sums.passes + restart.sums.passes + excluded.boundary + excluded.interrupted + excluded.short)
  return { strikes, excluded, live, restart }
}

if (import.meta.main) {
  const first = 56_200_000, matches = 200, seconds = 60
  const sample = Array.from({ length: matches }, (_, i) => {
    const game = watch(first + i, seconds)
    return [score(game, 200), score(game, 500)]
  })
  const report = { first, matches, seconds, ms200: summarize(sample.map(r => r[0])),
    ms500: summarize(sample.map(r => r[1])) }
  console.log(JSON.stringify(report, null, 2))
}
