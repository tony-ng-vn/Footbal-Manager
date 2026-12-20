import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { paired, recipient } from '../delay/summary.ts'
import { firstPass } from '../omissions/summary.ts'
import type { Pick } from '../windows/timeline.ts'
import type { Comparison, Pair } from './audit.ts'

type Motion = { x: number, y: number, vx: number, vy: number }
type Read = { id: string, keep: number[], received: number[] }
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const mean = (values: number[]) => values.length ? sum(values) / values.length : null

export function errors(records: { actual: Motion, early: Motion | null, late: Motion | null }[]) {
  const both = records.filter(r => r.early && r.late)
  function side(key: 'early' | 'late') {
    return {
      metres: mean(both.map(r => Math.hypot(r[key]!.x - r.actual.x, r[key]!.y - r.actual.y))),
      velocityError: mean(both.map(r => Math.hypot(r[key]!.vx - r.actual.vx, r[key]!.vy - r.actual.vy))),
    }
  }
  return { records: records.length, paired: both.length, missingEarly: records.filter(r => !r.early).length,
    missingLate: records.filter(r => !r.late).length, early: side('early'), late: side('late') }
}

export function exposure(early: Read[], late: Read[]) {
  const identity = (r: Read) => [r.id, r.keep.length]
  assert.deepEqual(early.map(identity), late.map(identity))
  const missed = (reads: Read[]) => sum(reads.map(r => r.keep.length - r.received.length))
  return { slots: sum(early.map(r => r.keep.length)), missedEarly: missed(early), missedLate: missed(late),
    unequal: early.filter((r, i) => r.received.length !== late[i].received.length).length }
}

type Choice = (Pick & { tick?: number }) | null | undefined
function choices(rows: { early: Choice, late: Choice }[]) {
  const changed = (select: (p: Choice) => unknown) =>
    rows.filter(r => !isDeepStrictEqual(select(r.early), select(r.late))).length
  return {
    either: rows.filter(p => p.early || p.late).length, both: rows.filter(p => p.early && p.late).length,
    options: changed(p => p?.candidates), action: changed(p => p?.action), recipient: changed(p => p?.receiver),
    kick: changed(p => p && [p.action, p.receiver, p.aim, p.swing]), tick: changed(p => p?.tick),
  }
}

// The existing timing helper takes the late schedule as its baseline.
// Compare the recipient of the first request independently of the strike.
function times(rows: Pair[]) {
  const events = paired(rows.map(({ early, late }) => ({ a: late.observed, b: early.observed,
    from: recipient(late.arm), to: recipient(early.arm) })))
  const known = rows.filter(r => firstPass(r.early.arm) && firstPass(r.late.arm))
  const same = known.filter(r => firstPass(r.early.arm) === firstPass(r.late.arm))
  const delta = same.map(r => r.early.observed.request! - r.late.observed.request!)
  return {
    ...events,
    firstRequest: { same: same.length, changed: known.length - same.length, unknown: events.request.both - known.length,
      earlier: delta.filter(d => d < 0).length, later: delta.filter(d => d > 0).length },
  }
}

function totals(pairs: Pair[]) {
  const tracks = pairs.flatMap(p => p.rivals)
  const coverage = pairs.map(p => exposure(p.early.reads, p.late.reads))
  const complete = pairs.filter((_, i) => !coverage[i].missedEarly && !coverage[i].missedLate)
  return {
    approaches: pairs.length,
    fixed: { all: errors(tracks), remembered: errors(tracks.filter(t => t.initial !== null)),
      absent: errors(tracks.filter(t => t.initial === null)), choices: choices(pairs.map(p => p.fixed)) },
    live: {
      slots: sum(coverage.map(c => c.slots)), missedEarly: sum(coverage.map(c => c.missedEarly)),
      missedLate: sum(coverage.map(c => c.missedLate)), unequalRivals: sum(coverage.map(c => c.unequal)),
      unequalApproaches: coverage.filter(c => c.unequal).length,
      capped: pairs.flatMap(p => [p.early, p.late]).filter(t => t.capped).length,
      movement: pairs.filter(p => p.split !== null).length,
      choices: choices(pairs.map(p => ({ early: p.early.arm.choices[0], late: p.late.arm.choices[0] }))),
      timing: times(pairs), complete: times(complete),
    },
  }
}

export function summarize(rows: Comparison[], seeds: number[]) {
  function groups(subset: Comparison[]) {
    const pairs = subset.flatMap(r => r.pairs)
    return (['earlier', 'exclusive'] as const).flatMap(group => [1, 2].map(count => {
      const active = pairs.filter(p => p.group === group && p.count === count)
      return { group, count, inactive: subset.length - active.length, ...totals(active) }
    }))
  }
  return { cases: rows.length, replays: 2 * sum(rows.map(r => r.pairs.length)), groups: groups(rows),
    press: [.64, .86].map(pressure => {
      const block = rows.filter(r => r.press === pressure)
      return { pressure, groups: groups(block), openings: seeds.map(seed => {
        const subset = block.filter(r => r.seed === seed)
        return { seed, cases: subset.length, groups: groups(subset).map(g => ({
          group: g.group, count: g.count, rivals: g.fixed.all.records, ...g.live.timing,
        })) }
      }) }
    }) }
}
