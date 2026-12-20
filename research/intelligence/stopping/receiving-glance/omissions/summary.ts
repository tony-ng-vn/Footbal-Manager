import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { paired, recipient } from '../delay/summary.ts'
import type { Arm, Choice } from '../execution/link.ts'
import type { Comparison } from './audit.ts'
import type { Removal } from './schedule.ts'

export function select<T>(trials: Partial<Record<Removal, T>>, key: Removal, control: T): T {
  if (key !== 'both') return trials[key] ?? control
  if (trials.earlier !== undefined && trials.exclusive !== undefined) assert(trials.both !== undefined)
  return trials.both ?? trials.earlier ?? trials.exclusive ?? control
}

export function firstPass(arm: Arm) {
  const request = arm.requests.find(r => r.action === 'pass')
  return arm.choices.find(c => c.tick === request?.origin)?.receiver ?? null
}

function kick(c?: Choice) {
  if (c) return { tick: c.tick, action: c.action, receiver: c.receiver, aim: c.aim, swing: c.swing }
}

// A positive gain means a request, strike or reception occurred only
// when the original observations were available. Count the reverse too.
function compare(rows: Comparison[], group: Removal) {
  const pairs = rows.map(({ trials, control: b }) => ({ a: select<typeof b>(trials, group, b), b }))
  const relevant = pairs.filter(p => p.a !== p.b)
  const reads = relevant.flatMap(p => p.a.reads)
  const times = (items: typeof pairs) => paired(items.map(({ a, b }) => ({
    a: a.observed, b: b.observed, from: recipient(a.arm), to: recipient(b.arm),
  })))
  const requests = relevant.filter(p => p.a.observed.request !== null && p.b.observed.request !== null)
  const known = requests.filter(({ a, b }) => firstPass(a.arm) && firstPass(b.arm))
  const same = known.filter(({ a, b }) => firstPass(a.arm) === firstPass(b.arm))
  return {
    rivals: reads.length,
    withheld: reads.reduce((n, r) => n + r.skipped.length, 0),
    affected: reads.filter(r => r.skipped.length).length,
    seenAgain: reads.filter(r => r.skipped.length && r.next !== null).length,
    sightAtLimit: relevant.filter(p => p.a.remaining.sight.length).length,
    motionAtLimit: relevant.filter(p => p.a.remaining.motion.length).length,
    differentMovement: relevant.filter(p => p.a.split !== null).length,
    differentKick: relevant.filter(({ a, b }) => !isDeepStrictEqual(kick(a.arm.choices[0]), kick(b.arm.choices[0]))).length,
    differentAction: relevant.filter(({ a, b }) => a.arm.choices[0]?.action !== b.arm.choices[0]?.action).length,
    firstRequests: {
      unknown: requests.length - known.length, different: known.length - same.length, same: same.length,
      earlierSame: same.filter(({ a, b }) => b.observed.request! < a.observed.request!).length,
      laterSame: same.filter(({ a, b }) => b.observed.request! > a.observed.request!).length,
    },
    relevant: times(relevant), all: times(pairs),
  }
}

function totals(rows: Comparison[]) {
  const trials = rows.flatMap(r => Object.values(r.trials))
  return { cases: rows.length, replays: trials.length, capped: trials.filter(t => t.capped).length,
    earlier: compare(rows, 'earlier'), exclusive: compare(rows, 'exclusive'), both: compare(rows, 'both') }
}

export function summarize(rows: Comparison[]) {
  const seeds = [...new Set(rows.map(r => r.seed))]
  return { ...totals(rows), press: [.64, .86].map(pressure => {
    const subset = rows.filter(r => r.press === pressure)
    const openings = seeds.map(seed => ({ seed, ...totals(subset.filter(r => r.seed === seed)) }))
    return { pressure, ...totals(subset), openings }
  }) }
}
