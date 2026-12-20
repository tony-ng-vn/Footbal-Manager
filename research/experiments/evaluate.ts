// A policy sees the current pass frame only. Replays share the same hidden run,
// physical constraints and six-second deadline, including for an expired choice.
import { passOptions, passStart } from '../../src/pass-scenarios.ts'
import { readPass, type Forecast } from '../../src/pass-forecast.ts'
import { decisionTicks, finishPossession } from '../../src/possession.ts'
import { timingInput } from '../../src/stopping.ts'
import { outcome } from '../../src/timing-traces.ts'
import { controller, type Model } from '../intelligence/stopping/policies.ts'
import { compare } from '../intelligence/stopping/paired.ts'

export function play(seed: number, runTicks: number, model: Model, fixedSlot: number, forecast: Forecast) {
  const start = passStart(seed)
  const options = passOptions(0, runTicks)
  function live(go: (x: number[], i: number) => boolean) {
    let index = 0, slot: number = decisionTicks.length
    const result = outcome(finishPossession(start, { ...options, shouldStart(seen) {
      const i = index++
      if (!go(timingInput(seen), i)) return false
      slot = i
      return true
    }}))
    return { slot, result }
  }
  const reader = readPass(forecast)
  const immediate = { slot: 0, result: outcome(finishPossession(start, options)) }
  const wait = { slot: 1, result: outcome(finishPossession(start, passOptions(decisionTicks[1], runTicks))) }
  const fixed = [immediate, wait][fixedSlot] ??
    { slot: fixedSlot, result: outcome(finishPossession(start, passOptions(decisionTicks[fixedSlot], runTicks))) }
  return { seed, runTicks, immediate, wait, fixed,
    forecast: live(x => reader.look(x).go), selected: live(controller(model)) }
}

type Row = ReturnType<typeof play>
const policies = ['immediate', 'wait', 'fixed', 'forecast', 'selected'] as const

export function summarize(rows: Row[]) {
  const hits = (key: typeof policies[number]) => rows.map(row => row[key].result.received)
  const now = hits('immediate')
  const scores = Object.fromEntries(policies.map(key => {
    const trials = rows.map(row => row[key])
    const { wins, losses, ...paired } = compare(hits(key), now, 1)
    return [key, {
      received: trials.filter(t => t.result.received).length,
      clean: trials.filter(t => t.result.clean).length,
      intercepted: trials.filter(t => t.result.intercepted).length,
      delayed: trials.filter(t => t.slot > 0 && t.slot < decisionTicks.length).length,
      expiry: trials.filter(t => t.slot === decisionTicks.length).length,
      won: wins, lost: losses, ...paired,
    }]
  }))
  // Show the first representative of each outcome pattern. Keep a deferred
  // choice visible even if it led to exactly the same result as starting now.
  const cases = new Map<string, Row>()
  for (const r of rows) {
    const key = [r.selected.slot > 0, r.immediate.result.received, r.selected.result.received,
      r.forecast.result.received].join()
    if (!cases.has(key)) cases.set(key, r)
  }
  const examples = [...cases.values()].map(r => ({
    seed: r.seed, runTicks: r.runTicks, slot: r.selected.slot, immediate: r.immediate.result.received,
    selected: r.selected.result.received, forecast: r.forecast.result.received, forecastSlot: r.forecast.slot,
  }))
  return { first: rows[0].seed, n: rows.length, scores, examples,
    vsForecast: compare(hits('selected'), hits('forecast'), 1),
    vsFixed: compare(hits('selected'), hits('fixed'), 1) }
}
