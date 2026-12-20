import assert from 'node:assert/strict'
import { passOptions } from '../../../../src/pass-scenarios.ts'
import { compareApproaches, type World } from '../../../../src/possession.ts'
import { timingInput } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { ceiling } from '../ceiling.ts'

const ticks = Array.from({ length: TICK_HZ + 1 }, (_, i) => i)
type Trial = Parameters<typeof ceiling>[0][number]

export function trace(world: World, run: number) {
  const { views, ends } = compareApproaches(world, passOptions(0, run), ticks)
  assert.equal(ends.length, ticks.length, 'An approach was unreachable')
  assert(!(ends.at(-1)!.touches[0]?.time < 1), 'Contact before the last choice')
  const x = views.map(timingInput)
  assert(x.length === ticks.length && x.every(v => v.length === 6 && v.every(Number.isFinite)))
  const results = ends.map(outcome)
  return { x, received: results.map(r => Number(r.received)), clean: results.map(r => Number(r.clean)),
    kicks: results.filter(r => r.kickTime !== null).length }
}

// ceiling remembers previous branches. Give it only the new observations
// since the last opportunity to act. An empty array reveals nothing.
function schedule(row: Trial, lookEvery: number, startEvery: number): Trial {
  const x: number[][] = [], y: number[] = []
  let sightings: number[] = []
  for (let tick = 0; tick < row.y.length; tick++) {
    if (tick % lookEvery === 0) sightings.push(...row.x[tick])
    if (tick % startEvery === 0) {
      x.push(sightings)
      y.push(row.y[tick])
      sightings = []
    }
  }
  return { x, y }
}

export function bounds(rows: Trial[]) {
  const immediate = rows.reduce((n, r) => n + r.y[0], 0)
  function best(lookEvery: number, startEvery: number) {
    const trials = rows.map(r => schedule(r, lookEvery, startEvery))
    const result = ceiling(trials)
    // Break ties by retaining immediate successes. One additional success
    // outweighs all possible tie points. Use only the additive observable score.
    const unit = trials.length + 1
    const weighted = trials.map(({ x, y }) => ({ x, y: y.map(hit => hit * (unit + y[0])) }))
    const kept = ceiling(weighted).observable - unit * result.observable
    assert(0 <= kept && kept <= Math.min(immediate, result.observable))
    assert(immediate <= result.opening && result.opening <= result.observable && result.observable <= result.omniscient)
    return { ...result, rescued: result.observable - kept, lost: immediate - kept }
  }
  const neither = best(2, 2), sights = best(1, 2), starts = best(2, 1), both = best(1, 1)
  for (const cell of [sights, starts]) {
    assert(neither.observable <= cell.observable && cell.observable <= both.observable)
  }
  return { immediate, neither, sights, starts, both }
}

// Once two responses have different histories, they stay distinguishable
// even if the players later reach the same place. Compare the first split.
export function separation(rows: { x: number[][] }[]) {
  let at100 = false, at50 = false
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < i; j++) {
      const different = (v: number[], t: number) => v.some((a, k) => a !== rows[j].x[t][k])
      const first = rows[i].x.findIndex(different)
      if (first < 0 || first % 2 === 0) continue
      at50 = true
      // At the next 100 ms choice, a remembered look helps tell them
      // apart only if the current views have already converged.
      if (!different(rows[i].x[first + 1], first + 1)) at100 = true
    }
  }
  return { at100, at50 }
}
