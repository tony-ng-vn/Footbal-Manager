import type { Attention } from './attention.ts'
import { gap, wrap, type Look, type Mind } from './perception.ts'

// The two rows ask the same question from opposite shoulders. No clock,
// seed, future trajectory, reaction setting or world-state reference.
export const columns = ['ballRange', 'ballSpeed', 'ballUncertainty', 'passerGap',
  'defenderAge', 'defenderRange', 'defenderSide', 'gaze', 'recentHere', 'recentOther', 'ownSpeed']

export function features() {
  // A bounded history of sampled directions preserves negative observations
  // too. A recently inspected sector can have contained nobody.
  let left = 0, right = 0
  return ({ self, gaze, ball, passer, defender }: Mind) => {
    const yaw = wrap(gaze - self.facing)
    left = yaw < -.8 ? 8 : Math.max(0, left - 1)
    right = yaw > .8 ? 8 : Math.max(0, right - 1)
    const common = [
      ball ? gap(self, ball) : -1, ball ? Math.hypot(ball.vx, ball.vy) : -1,
      ball?.uncertainty ?? -1, passer && ball ? gap(passer, ball) : -1,
      defender?.age ?? -1, defender ? gap(self, defender) : -1,
    ]
    const side = defender ? Math.sign(defender.y - self.y) : 0
    const speed = Math.hypot(self.vx, self.vy)
    return [[...common, side, -yaw, left, right, speed], [...common, -side, yaw, right, left, speed]]
  }
}

// [split column (-1 for leaf), threshold or leaf value, lower child, upper child]
export type Node = [number, number, number, number]
export type Model = { trees: Node[][] }
export function score(model: Model, row: number[]) {
  let value = 0
  for (const tree of model.trees) {
    let node = tree[0]
    while (node[0] >= 0) node = tree[Math.fround(row[node[0]]) <= node[1] ? node[2] : node[3]]
    value += node[1]
  }
  return value / model.trees.length
}

export function choose(model: Model, x: number[][]): Look {
  const left = score(model, x[0]), right = score(model, x[1])
  if (Math.max(left, right) <= 0) return 0
  return left > right ? -1 : 1
}

export function controller(model: Model): Attention {
  const observe = features()
  return { decide: mind => choose(model, observe(mind)) }
}
