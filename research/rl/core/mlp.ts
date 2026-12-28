// A tiny dense network evaluated from JSON weights, plus the two sampling
// heads trainers need. Layout matches torch.nn.Linear: w[out][in], b[out].
import type { Rng } from './rng.ts'

export type Layer = { w: number[][], b: number[] }
export type Mlp = { layers: Layer[], activation?: 'tanh' | 'relu' }

function finiteWeights(w: number[][], b: number[]) {
  // Preserve native errors for malformed containers that passed the shape check.
  if (!Array.isArray(w) || !Array.isArray(b)) return [...b, ...w.flat()].every(Number.isFinite)
  // Spread visits missing biases as undefined. Flat skips holes at both
  // levels and treats a non-array row as a single value.
  for (const bias of b) if (!Number.isFinite(bias)) return false
  return w.every(row => Array.isArray(row) ? row.every(Number.isFinite) : Number.isFinite(row))
}

export function check(net: Mlp, inputs?: number, outputs?: number) {
  if (!net?.layers?.length) throw new RangeError('Expected at least one layer')
  let width = inputs ?? net.layers[0].w[0]?.length
  for (const { w, b } of net.layers) {
    if (w.length !== b.length || !w.length || w.some(row => row.length !== width))
      throw new RangeError('Inconsistent layer shape')
    if (!finiteWeights(w, b)) throw new RangeError('Non-finite weight')
    width = w.length
  }
  if (outputs !== undefined && width !== outputs) throw new RangeError(`Expected ${outputs} outputs, found ${width}`)
  return net
}

export function forward(net: Mlp, input: readonly number[]): number[] {
  let x = input as number[]
  const last = net.layers.length - 1
  for (let l = 0; l <= last; l++) {
    const { w, b } = net.layers[l]
    const y = new Array<number>(b.length)
    for (let i = 0; i < b.length; i++) {
      const row = w[i]
      let sum = b[i]
      for (let j = 0; j < row.length; j++) sum += row[j] * x[j]
      y[i] = l === last ? sum : net.activation === 'relu' ? Math.max(0, sum) : Math.tanh(sum)
    }
    x = y
  }
  return x
}

const LOG_2PI = Math.log(2 * Math.PI)

// Diagonal Gaussian over raw commands. The caller applies any squashing or
// clipping afterwards as a fixed actuator transform, so the log-probability
// of the raw sample is all a trainer needs. With explore off, act = mean.
export function gaussian(mean: readonly number[], std: number | readonly number[], rng: Rng, explore: boolean) {
  const act = new Array<number>(mean.length)
  let logp = 0
  for (let i = 0; i < mean.length; i++) {
    const s = typeof std === 'number' ? std : std[i]
    if (!(s > 0)) throw new RangeError('Expected a positive standard deviation')
    const z = explore ? rng.normal() : 0
    act[i] = mean[i] + s * z
    logp += -.5 * z * z - Math.log(s) - .5 * LOG_2PI
  }
  return { act, logp }
}

// Categorical over logits with an optional mask of legal choices (1 = legal).
// With explore off, the choice is the legal argmax (first on ties).
export function categorical(logits: readonly number[], rng: Rng, explore: boolean, mask?: readonly number[]) {
  let top = -Infinity, best = -1
  for (let i = 0; i < logits.length; i++) {
    if (mask && !mask[i]) continue
    if (logits[i] > top) { top = logits[i]; best = i }
  }
  if (best < 0) throw new RangeError('No legal choice')
  let total = 0
  const p = logits.map((l, i) => {
    const e = mask && !mask[i] ? 0 : Math.exp(l - top)
    total += e
    return e
  })
  let choice = best
  if (explore) {
    let u = rng.next() * total
    choice = -1
    for (let i = 0; i < p.length; i++) {
      if (!p[i]) continue
      choice = i
      u -= p[i]
      if (u < 0) break
    }
  }
  return { choice, logp: Math.log(p[choice] / total), probs: p.map(v => v / total) }
}
