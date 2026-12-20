// A policy sees the current pass frame only. Replays share the same hidden run,
// physical constraints and six-second deadline, including for an expired choice.
import { pairedTrial } from '../intelligence/stopping/comparison.ts'
import { readPass, type Forecast } from '../../src/pass-forecast.ts'
import { decisionTicks } from '../../src/possession.ts'
import { timingInput } from '../../src/stopping.ts'
import { controller, type Model } from '../intelligence/stopping/policies.ts'
import { compare } from '../intelligence/stopping/paired.ts'

export function play(seed: number, runTicks: number, model: Model, fixedSlot: number, forecast: Forecast, control?: Model) {
  const trial = pairedTrial(seed, runTicks)
  function use(net: Model) {
    const choose = controller(net)
    return trial.live((seen, i) => choose(timingInput(seen), i))
  }
  const reference = trial.live(readPass(forecast).shouldStart)
  const selected = use(model)
  const matched = control && use(control)
  return { seed, runTicks, immediate: trial.fixed(0), wait: trial.fixed(1), fixed: trial.fixed(fixedSlot),
    forecast: reference, selected, control: matched }
}

type Row = ReturnType<typeof play>
const policies = ['immediate', 'wait', 'fixed', 'forecast', 'selected', 'control'] as const

export function summarize(rows: Row[]) {
  const keys = policies.filter(key => rows[0][key])
  const hits = (key: typeof policies[number]) => rows.map(row => row[key]!.result.received)
  const now = hits('immediate')
  const scores = Object.fromEntries(keys.map(key => {
    const trials = rows.map(row => row[key]!)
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
    vsControl: rows[0].control && compare(hits('selected'), hits('control'), 1),
    vsForecast: compare(hits('selected'), hits('forecast'), 1),
    vsFixed: compare(hits('selected'), hits('fixed'), 1) }
}
