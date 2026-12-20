import assert from 'node:assert/strict'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, observe } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { compare } from '../../stopping/paired.ts'
import { decide, type Policy } from '../competition/policy.ts'

export function opening(seed: number) {
  const world = passStart(seed)
  const seen = observe(world, world.players[0], false)
  const kick = (wait: number, run: number) => outcome(finishPossession(world, passOptions(wait, run)))
  return { seen, kick }
}

// Rows are contiguous by opening, then defender duration, then exploration stream.
export function difference(a: boolean[], b: boolean[], streams: number, durations: number) {
  assert.equal(a.length, b.length)
  assert.equal(a.length % (streams * durations), 0)
  const { wins, losses, delta, ci95 } = compare(a, b, streams * durations)
  const netByStream = Array<number>(streams).fill(0)
  a.forEach((hit, i) => { netByStream[i % streams] += Number(hit) - Number(b[i]) })
  return { wins, losses, delta, ci95, netByStream }
}

export function clears(gain: { delta: number, ci95: number[] | null, netByStream: number[] }) {
  return gain.delta > .01 && (gain.ci95?.[0] ?? 0) > 0 && gain.netByStream.every(n => n > 0)
}

type Rows = Record<string, ReturnType<typeof outcome>[]>
export type Policies = Record<string, Policy[]>

function summarize(rows: Rows, streams: number, durations: number) {
  const plays = rows.fixed.length
  const totals = Object.fromEntries(Object.entries(rows).map(([name, results]) => {
    assert.equal(results.length, plays)
    const count = (key: 'received' | 'clean' | 'intercepted' | 'loose' | 'retained') =>
      results.filter(o => o[key]).length
    const intercepted = count('intercepted'), retained = count('retained'), loose = count('loose')
    assert.equal(intercepted + retained + loose, plays)
    return [name, { received: count('received'), clean: count('clean'), intercepted, loose, retained,
      failedKicks: results.filter(o => o.kickTime === null).length }]
  }))
  const pairs = [['fixed', 'control'], ['fixed', 'now']]
  if (rows.latest) {
    pairs.push(['history', 'latest'])
    for (const arm of ['latest', 'history']) {
      pairs.push([arm + 'Mid', 'fixed'], [arm, 'fixed'], [arm, arm + 'Mid'])
    }
  }
  const hits = (name: string) => rows[name].map(o => o.received)
  const paired = Object.fromEntries(pairs.map(([a, b]) =>
    [a + '-' + b, difference(hits(a), hits(b), streams, durations)]))
  return { plays, totals, paired }
}

export const odd = [1, 3, 5, 7, 9, 11, 13, 15]

export function evaluate(policies: Policies, first: number, size: number, runs: number[]) {
  const names = Object.keys(policies), streams = policies.fixed.length
  const empty = (): Rows => Object.fromEntries(names.map(name => [name, []]))
  const rows: Record<string, Rows> = Object.fromEntries(runs.map(run => ['D' + run, empty()]))
  if (odd.every(run => runs.includes(run))) rows.odd = empty()
  const waitCounts = Object.fromEntries(names.map(name => [name, decisionTicks.map(() => 0)]))
  let trials = 0
  for (let i = 0; i < size; i++) {
    const { seen, kick } = opening(first + i)
    const chosen = Object.fromEntries(names.map(name => [name, policies[name].map(p => {
      const wait = decide(p, seen)
      assert.ok(decisionTicks.includes(wait))
      waitCounts[name][decisionTicks.indexOf(wait)]++
      return wait
    })]))
    for (const run of runs) {
      // Share identical plays only during frozen scoring. No exploration or feedback.
      const played = new Map<number, ReturnType<typeof outcome>>()
      for (const name of names) for (const wait of chosen[name]) {
        if (!played.has(wait)) played.set(wait, kick(wait, run))
        const result = played.get(wait)!
        rows['D' + run][name].push(result)
        if (rows.odd && odd.includes(run)) rows.odd[name].push(result)
      }
      trials += played.size
    }
  }
  const panels = Object.fromEntries(Object.entries(rows).map(([name, group]) => {
    const durations = name === 'odd' ? odd.length : 1
    assert.equal(group.fixed.length, size * streams * durations)
    return [name, summarize(group, streams, durations)]
  }))
  return { first, openings: size, streams, trials, waitCounts, panels }
}
