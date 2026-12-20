// This file has no access to the simulator. Times are seconds after the last look.
export const gap = 0.2
export const horizons = [0.1, 0.3, 0.5] as const
export const simple = ['hold', 'drift', 'coast'] as const
export const learned = ['one', 'two', 'three', 'exact', 'trace'] as const
export type Method = typeof simple[number] | typeof learned[number]
export type Point = [number, number]
export type Sightings = {
  now: Point, previous: Point, first: Point, velocity: Point, previousVelocity: Point
}

function difference(a: Point, b: Point): Point {
  return [(a[0] - b[0]) / gap, (a[1] - b[1]) / gap]
}

export function input(method: Method, s: Sightings) {
  if (method === 'one' || method === 'hold') return [...s.now]
  if (method === 'exact' || method === 'coast') return [...s.now, ...s.velocity]
  const pair = [...s.now, ...difference(s.now, s.previous)]
  if (method === 'three') return [...pair, ...difference(s.previous, s.first)]
  if (method === 'trace') return [...pair, ...s.velocity, ...s.previousVelocity]
  return pair
}

// One shared reflection preserves lane crossings even if the earlier look
// was on the other side. A different sign per sighting would hide reversals.
function quadratic(raw: number[], side: number) {
  const x = raw.map((v,i) => v * (i % 2 ? side : 1) / 5)
  const terms = [1, ...x]
  for (let i = 0; i < x.length; i++) {
    for (let j = 0; j <= i; j++) terms.push(x[i] * x[j])
  }
  return terms
}

export function forecast(method: Method, seen: Sightings, weights?: number[][]): Point[] {
  const raw = input(method, seen)
  const [x, y, vx = 0, vy = 0] = raw
  if (method === 'hold' || method === 'drift' || method === 'coast') {
    return horizons.map(t => [x + vx * t, y + vy * t])
  }
  if (!weights) throw Error('Missing fit for ' + method)
  const side = Math.sign(y) || 1
  const terms = quadratic(raw, side)
  const d = weights.map(row => row.reduce((sum,w,i) => sum + w * terms[i], 0))
  return horizons.map((_,i) => [x + d[2*i], y + side * d[2*i + 1]])
}

// Solve all six ridge targets together. The positive penalty on every
// nonconstant term makes the normal matrix positive definite.
export function fit(method: typeof learned[number], rows: {seen: Sightings, truth: Point[]}[]) {
  const n = quadratic(input(method, rows[0].seen), 1).length
  const m = 2 * horizons.length
  const a = Array.from({length:n}, () => new Array<number>(n+m).fill(0))
  for (let i = 1; i < n; i++) a[i][i] = 0.1
  for (const {seen, truth} of rows) {
    const [x,y] = seen.now
    const side = Math.sign(y) || 1
    const terms = quadratic(input(method, seen), side)
    const row = [...terms, ...truth.flatMap(([u,v]) => [u-x, side*(v-y)])]
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n+m; j++) a[i][j] += terms[i] * row[j]
    }
  }
  for (let k = 0; k < n; k++) {
    const pivot = a[k][k]
    if (!(pivot > 0)) throw Error('Invalid fit')
    for (let j = k; j < n+m; j++) a[k][j] /= pivot
    for (let i = 0; i < n; i++) {
      if (i === k) continue
      const factor = a[i][k]
      for (let j = k; j < n+m; j++) a[i][j] -= factor * a[k][j]
    }
  }
  return Array.from({length:m}, (_,j) => a.map(row => row[n+j]))
}
