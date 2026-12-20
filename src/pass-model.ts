import { observe, type World, type Observation } from './possession.ts'
import { TICK_HZ } from './types.ts'

export const timings = [0, 7] as const
export const choices = timings.map(t => t ? 'Wait ' + (t / TICK_HZ).toFixed(2) + ' s' : 'Go now')

// The passer sees the current scene once, before either approach is simulated.
// Express distances and velocity in the ball-to-teammate frame. These fixed
// scales are in metres and m/s, independent of training or evaluation samples.
export function passInput(world: World) {
  const passer = world.players.find(p => p.id === 'home-8')!
  return sightInput(observe(world, passer, false))
}

export function sightInput({ self, position: ball, others }: Observation) {
  const mate = others.find(p => p.team === self.team)!
  const rival = others.find(p => p.team !== self.team)!
  const dx = mate.x - ball.x, dy = mate.y - ball.y
  const length = Math.hypot(dx, dy)
  const ux = dx / length, uy = dy / length
  const x = rival.x - ball.x, y = rival.y - ball.y
  return [
    length / 20, Math.hypot(self.x - ball.x, self.y - ball.y) / 3,
    (ux * x + uy * y) / 20, (ux * y - uy * x) / 8,
    (ux * rival.vx + uy * rival.vy) / 6, (ux * rival.vy - uy * rival.vx) / 6,
  ]
}

export type Network = { w1: number[][], b1: number[], w2: number[][], b2: number[] }

// Same two dense layers as the CPU trainer. No simulator rollouts during selection.
export function forward(model: Network, x: number[]) {
  const layer = (w: number[][], b: number[], inputs: number[]) =>
    w.map((row, j) => row.reduce((s, v, i) => s + v * inputs[i], b[j]))
  const hidden = layer(model.w1, model.b1, x).map(Math.tanh)
  const logits = layer(model.w2, model.b2, hidden)
  return { hidden, logits, scores: logits.map(v => 1 / (1 + Math.exp(-v))) }
}

export function predict(model: Network, x: number[]) {
  return forward(model, x).scores
}

export function choose(scores: number[]) {
  return scores[1] > scores[0] ? 1 : 0
}

// Reflection symmetry for this drill only. Neither foot has a side preference.
export function reflect(x: number[]) {
  const side = Math.sign(x[3]) || 1
  return [x[0], x[1], x[2], side * x[3], x[4], side * x[5]]
}
