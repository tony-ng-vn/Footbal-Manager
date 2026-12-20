// Inference only. Separate the opening forecast, new evidence and the
// command. The motor does not have access to the forecast or its labels.
import { predict, type Network } from '../../../../src/pass-model.ts'
import { timingInput, trainingRuns } from '../../../../src/stopping.ts'
import { projection } from '../competition/policy.ts'
import { cue, menu, track, type Reader } from './commands.ts'

export type Table = {cuts:number[],values:number[][]}
export type Model = {table:Table} | {nets:Network[]}
export type Evidence = Record<number,number[]>[]
export type Checkpoint = {received:Model, clean:Model, constant:number, evidence:Evidence}
export type Mode = 'single' | 'plan' | 'update' | 'continuous'
const size = menu.length
const prior = trainingRuns.map(() => 1)

export function estimate(model:Model, x:number[]) {
  if ('table' in model) {
    const index = model.table.cuts.findIndex(c => x.at(-1)! <= c)
    return model.table.values[index < 0 ? model.table.cuts.length : index]
  }
  const predictions = model.nets.map(net => predict(net,x))
  return predictions[0].map((_,j) => predictions.reduce((sum,y) => sum + y[j],0) / predictions.length)
}

// A pair is encoded as first * size + second. A refreshed belief cannot
// change the first command. The single-command control must repeat it.
export function choosePair(values:number[], weights = prior, started?:number, single = false) {
  let best = -Infinity, pair = -1
  for (const a of started === undefined ? menu : [started]) {
    for (const b of single ? [a] : menu) {
      const k = a * size + b
      const score = weights.reduce((s,w,r) => s + w * values[r*size*size+k],0)
      if (score > best) { best = score; pair = k }
    }
  }
  if (pair < 0) throw new Error('No feasible command pair')
  return pair
}

export function reader(model:Model, evidence:Evidence | ((bin:number) => number[] | undefined), mode:Mode) {
  const state = { opening:-1, last:-1, changes:0, looks:0 }
  let values:number[], change:ReturnType<typeof track>
  const read:Reader = (seen,tick) => {
    if (tick === 0) {
      const x = timingInput(seen)
      values = estimate(model,[...x,projection(x)])
      state.opening = state.last = choosePair(values,prior,undefined,mode === 'single')
      change = track(seen)
    }
    const first = Math.floor(state.opening / size)
    if (tick < cue) return first
    if (mode === 'continuous' || (mode === 'update' && tick === cue)) {
      const bin = change(seen)
      const weights = (typeof evidence === 'function' ? evidence(bin) : evidence[tick-cue]?.[bin]) ?? prior
      const next = choosePair(values,weights,first)
      state.changes += +(state.last !== next)
      state.looks++
      state.last = next
    }
    return state.last % size
  }
  return { read, state }
}
