// A small dense network evaluated from frozen JSON weights, and the two
// decision heads the research modules use, in evaluation mode only.
// Layout matches torch.nn.Linear: w[out][in], b[out]. The arithmetic is the
// order of research/rl/core/mlp.ts, operation for operation, so the same
// weights give the same bits. `tanh` is the portable one from ./math.ts.
import { tanh } from './math.ts'

export type Layer = { w: number[][], b: number[] }
export type Mlp = { layers: Layer[], activation?: 'tanh' | 'relu' }

export function check(net: Mlp, inputs?: number, outputs?: number) {
  if (!net?.layers?.length) throw new RangeError('Expected at least one layer')
  let width = inputs ?? net.layers[0].w[0]?.length
  for (const { w, b } of net.layers) {
    if (w.length !== b.length || !w.length || w.some(row => row.length !== width))
      throw new RangeError('Inconsistent layer shape')
    if (![...b, ...w.flat()].every(Number.isFinite)) throw new RangeError('Non-finite weight')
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
      y[i] = l === last ? sum : net.activation === 'relu' ? Math.max(0, sum) : tanh(sum)
    }
    x = y
  }
  return x
}

// The mean of a diagonal Gaussian head, as its sampler returns it with
// exploration off: mean + std * 0. Kept literal so a -0 stays what it was.
export function mean(values: readonly number[], std: number | readonly number[]) {
  return values.map((m, i) => {
    const s = typeof std === 'number' ? std : std[i]
    if (!(s > 0)) throw new RangeError('Expected a positive standard deviation')
    return m + s * 0
  })
}

// The legal argmax of a categorical head (first on ties), as its sampler
// chooses with exploration off. 1 in the mask is legal.
export function argmax(logits: readonly number[], mask?: readonly number[]) {
  let top = -Infinity, best = -1
  for (let i = 0; i < logits.length; i++) {
    if (mask && !mask[i]) continue
    if (logits[i] > top) { top = logits[i]; best = i }
  }
  if (best < 0) throw new RangeError('No legal choice')
  return best
}
