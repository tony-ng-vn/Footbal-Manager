// Only the player's own observation and proposed kick enter these functions.
import { cos, sin } from '../../../src/small-match/angles.ts'
import type { Belief, Intent } from '../../../src/small-match/model.ts'
import type { Release } from '../../../src/small-match/player.ts'

export const actions = ['go', 'delay', 'reconsider'] as const
export type Weights = { w: number[][], b: number[] }
export type Network = { size: number, layers: Weights[] }

// Express motion in the frame of the proposed pass. The same weights serve
// either team. No actor number, seed, match clock or hidden position.
export function features(view: Belief, plan: Intent) {
  const { self, ball, others } = view
  if (!ball || !plan.aim || plan.action !== 'pass') throw Error('Expected a pass with a visible target')
  const { aim } = plan
  const ux = cos(plan.facing), uy = sin(plan.facing)
  const along = (x: number, y: number) => ux * x + uy * y
  const across = (x: number, y: number) => ux * y - uy * x
  const dx = ball.x - self.x, dy = ball.y - self.y
  const x = along(dx, dy), y = across(dx, dy)
  const v = along(self.vx - ball.vx, self.vy - ball.vy)
  const w = across(self.vx - ball.vx, self.vy - ball.vy)
  const d = Math.hypot(aim.x - ball.x, aim.y - ball.y)
  const body = [
    x - 1, Math.abs(y) * 5, v / 4, Math.abs(w) / 3, Math.abs(y - .1 * w) * 3,
    (x - .1 * v - .6) * 2, Math.abs(sin(self.facing - plan.facing)),
    cos(self.facing - plan.facing), along(ball.vx, ball.vy) / 3, Math.abs(across(ball.vx, ball.vy)) / 3,
    plan.swing / 10, d / 12, +view.justTouched,
  ]
  const rivals = others.filter(p => p.team !== self.team)
  const mates = others.filter(p => p.team === self.team)
  const distanceToAim = (p: typeof others[number]) => Math.hypot(p.x - aim.x, p.y - aim.y)
  const mate = mates.sort((a, b) => distanceToAim(a) - distanceToAim(b))[0]
  // Bind pressure to the same estimate the existing player uses. Zero also
  // covers a rival who is too far away or last seen too long ago.
  const pressure = Math.max(0, ...rivals.map(p => 1 - Math.hypot(p.x - ball.x, p.y - ball.y) / 3 - p.age))
  const space = (t: number) => {
    let near = 6, lane = 4, end = 6
    for (const p of rivals) {
      const x = p.x + t * p.vx - ball.x, y = p.y + t * p.vy - ball.y
      const a = along(x, y), b = across(x, y)
      const uncertainty = 3 * p.age
      near = Math.min(near, Math.hypot(x, y) + uncertainty)
      lane = Math.min(lane, Math.hypot(a - Math.min(d, Math.max(0, a)), b) + uncertainty)
      end = Math.min(end, Math.hypot(a - d, b) + uncertainty)
    }
    return [near / 6, lane / 4, end / 6]
  }
  const now = space(0), ahead = space(.25)
  const context = [pressure, rivals.length / 3, ...now, ...ahead,
    ...ahead.map((a, i) => 2 * (a - now[i])), mate ? distanceToAim(mate) / 4 : 1,
    mate?.age ?? 1, mate ? along(mate.vx, mate.vy) / 6 : 0, mate ? Math.abs(across(mate.vx, mate.vy)) / 6 : 0]
  return { body, context }
}

export function scores(net: Network, input: number[]) {
  let x = input.slice(0, net.size)
  for (const [i, layer] of net.layers.entries()) {
    x = layer.w.map((row, j) => {
      const v = row.reduce((n, w, k) => n + w * x[k], layer.b[j])
      return i === net.layers.length - 1 ? v : Math.max(0, v)
    })
  }
  return x
}

export function policy(net: Network): Release {
  return (view, plan) => {
    if (plan.action !== 'pass') return 'go'
    const { body, context } = features(view, plan)
    const values = scores(net, [...body, ...context])
    return actions[values.indexOf(Math.max(...values))]
  }
}
