// Offline diagnostic on selection starts. The two plans receive the same
// opening sighting before any hidden defender commitment is chosen.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { physicsFingerprint } from '../../simulation-engine/batch.ts'
import { readPass, type Forecast } from '../../src/pass-forecast.ts'
import { passOptions, passStart } from '../../src/pass-scenarios.ts'
import { compareApproaches, decisionTicks, observe, type World } from '../../src/possession.ts'
import { timingInput, trainingRuns } from '../../src/stopping.ts'
import { outcome, scanTimings } from '../../src/timing-traces.ts'
import { TICK_HZ } from '../../src/types.ts'
import { ceiling } from '../intelligence/stopping/ceiling.ts'
import { delay, type Model } from '../intelligence/stopping/policies.ts'

export function contacts(world: World, runTicks: number, slots: number[]) {
  const unique = [...new Set(slots)].sort((a, b) => a - b)
  const { ends } = compareApproaches(world, passOptions(0, runTicks), unique.map(i => decisionTicks[i]))
  assert.equal(ends.length, unique.length, 'Unreachable approach')
  return new Map(ends.map((end, i) => {
    const { received, clean, kickTime: kick } = outcome(end)
    const touch = end.touches.find(t => t.player === 'away-3')?.time ?? null
    return [unique[i], { received, clean, kick, touch, control: end.control ?? null }]
  }))
}

function compare(seed: number, model: Model, forecast: Forecast) {
  const world = passStart(seed)
  const passer = world.players.find(p => p.id === passOptions(0).passerId)!
  const sight = timingInput(observe(world, passer, false))
  const plans = { selected: delay(model, sight, 0), forecast: readPass(forecast).look(sight).start }
  const responses = decisionTicks.filter(t => t <= trainingRuns.at(-1)!)
  return responses.map(ticks => {
    const plays = contacts(world, ticks, [0, plans.selected, plans.forecast])
    return { seed, plans, ticks, immediate: plays.get(0)!,
      selected: plays.get(plans.selected)!, forecast: plays.get(plans.forecast)! }
  })
}

// Hindsight only. Keep every response where either original option worked.
export function preservation(rows: Parameters<typeof ceiling>[0], slot: number) {
  const needed = rows.filter(r => r.y[0] || r.y[slot])
  if (!needed.length) throw new Error('Expected a successful response')
  const { opening, observable } = ceiling(needed)
  if (opening === needed.length) return 'common'
  return observable === needed.length ? 'observable' : 'impossible'
}

type Row = ReturnType<typeof compare>[number]
// Check every legal start for the first contrast before inferring that
// the conflicting responses actually require different decisions.
function alternatives(a: Row, b: Row) {
  const one = scanTimings(a.seed, a.ticks), two = scanTimings(b.seed, b.ticks)
  const i = one.x.findIndex((x, j) => x.some((v, k) => v !== two.x[j][k]))
  return { firstVisibleDifference: i < 0 ? null : decisionTicks[i] / TICK_HZ,
    sharedStarts: decisionTicks.filter((_, j) => one.y[j] && two.y[j]).map(t => t / TICK_HZ) }
}

function summarize(openings: Row[][], key: 'selected' | 'forecast') {
  const rescue = (r: Row) => r[key].received && !r.immediate.received
  const loss = (r: Row) => !r[key].received && r.immediate.received
  const both = openings.filter(group => group.some(rescue) && group.some(loss))
  const limits = { common: 0, observable: 0, impossible: 0 }
  let firstObservable: number | null = null
  for (const group of both) {
    const slot = group[0].plans[key]
    const timings = group.map(r => {
      const trial = scanTimings(r.seed, r.ticks)
      assert.equal(trial.y[0], Number(r.immediate.received))
      assert.equal(trial.y[slot], Number(r[key].received))
      return trial
    })
    const kind = preservation(timings, slot)
    limits[kind]++
    if (kind === 'observable') firstObservable ??= group[0].seed
  }
  const example = (r: Row) => ({ commitment: r.ticks / TICK_HZ, immediate: r.immediate, delayed: r[key] })
  const rows = openings.flat()
  function count(group: Row[]) {
    const won = group.filter(rescue), lost = group.filter(loss)
    return { trials: group.length, immediate: group.filter(r => r.immediate.received).length,
      received: group.filter(r => r[key].received).length,
      cleanNow: group.filter(r => r.immediate.clean).length, cleanPlan: group.filter(r => r[key].clean).length,
      rescued: won.length, lost: lost.length, cleanRescues: won.filter(r => r[key].clean).length,
      cleanLosses: lost.filter(r => r.immediate.clean).length }
  }
  const familiar = (r: Row) => trainingRuns.some(t => t === r.ticks)
  function first(group: Row[]) {
    const a = group.find(rescue)!, b = group.find(loss)!
    return { seed: a.seed, wait: decisionTicks[a.plans[key]] / TICK_HZ,
      rescue: example(a), loss: example(b), ...alternatives(a, b) }
  }
  return {
    delayedOpenings: openings.filter(([r]) => r.plans[key] > 0).length,
    familiar: count(rows.filter(familiar)), intermediate: count(rows.filter(r => !familiar(r))),
    reversals: both.length, limits, firstObservable,
    first: both.length ? first(both[0]) : null,
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  const folder = './results/project-distance/'
  const saved = JSON.parse(read(folder + 'summary.json'))
  const fit = read(folder + 'frozen.json').trimEnd()
  const reference = read('../intelligence/stopping/results/policy.json')
  assert.equal(physicsFingerprint(), saved.data.physics)
  assert.equal(hash('sha256', fit), saved.fingerprint)
  assert.equal(hash('sha256', reference), saved.data.baseline)
  const { model } = JSON.parse(fit)
  assert.equal(model.mode, 'direct')
  const forecast = JSON.parse(reference)
  const openings = Array.from({ length: 800 }, (_, i) => compare(110000 + i, model, forecast))
  console.log(JSON.stringify({ selected: summarize(openings, 'selected'), forecast: summarize(openings, 'forecast') }, null, 2))
}
