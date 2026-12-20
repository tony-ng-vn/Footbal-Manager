import type { Race } from './space.ts'
import type { Trial } from './trials.ts'

const coastEdges = [-.15, -.075, 0, .1, .2, .4, .8, 1.6]
const reachEdges = [-.75, -.4, -.2, -.1, 0, .1, .2, .4, .8]
const bin = (x: number, edges: number[]) => edges.filter(e => x > e).length
const coastKey = (q: Race) => bin(q.coast.gap, coastEdges)
const reachKey = (q: Race) => bin(q.reach.gap, reachEdges)
const pairKey = (q: Race) => coastKey(q) * (reachEdges.length + 1) + reachKey(q)

// Columns are next near, next far, control near and control far.
// A deeper runner can still recover after an earlier deflection.
function rates(rows: Trial[], prior = [0, 0, 0, 0], weight = 0) {
  return prior.map((p, i) => (weight * p + rows.reduce((s, r) => s + r.y[i], 0)) / (rows.length + weight))
}

export function fit(rows: Trial[]) {
  const rate = rates(rows)
  function table(key: (q: Race) => number, weight: number, prior: (q: Race) => number[]) {
    const groups = new Map<number, Trial[]>()
    for (const r of rows) {
      const k = key(r.query)
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(r)
    }
    const cells: Record<number, number[]> = {}
    for (const [k, g] of groups) cells[k] = rates(g, prior(g[0].query), weight)
    return cells
  }
  const coast = table(coastKey, 2, () => rate)
  const reach = table(reachKey, 2, () => rate)
  const joint = table(pairKey, 8, q => coast[coastKey(q)])
  return { rate, coast, reach, joint }
}

export type Model = ReturnType<typeof fit>

export function predict(model: Model, q: Race) {
  function raw({ winner }: Race['coast']) {
    const a = Number(winner === 'near'), b = Number(winner === 'far')
    return [a, b, a, b]
  }
  const byCoast = model.coast[coastKey(q)] ?? model.rate
  return {
    rate: model.rate, still: raw(q.still), coast: raw(q.coast), reach: raw(q.reach),
    byCoast, byReach: model.reach[reachKey(q)] ?? model.rate,
    joint: model.joint[pairKey(q)] ?? byCoast,
  }
}
