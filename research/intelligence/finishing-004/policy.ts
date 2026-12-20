// Research-only. Consume a belief, never the ball's hidden velocity or the simulator.
import { field, type Belief, type Intent } from '../../../src/small-match/model.ts'
import { atan2, sin } from '../../../src/small-match/angles.ts'
import { roll } from '../../../src/small-match/perception/sight.ts'
import { OFFSET } from '../../../src/possession.ts'

export const period = 4 // decision every four observation ticks
export type Actor = { hidden: number[][], bias: number[], output: number[][], offset: number[], forecast?: number[] }
export type Command = number[]

// Forecast from the player's last observation only. A single coefficient
// means the same horizon on every decision. Five allow it to depend on motion.
export function lookAhead({ self, ball }: Belief, w?: number[]) {
  if (!ball || !w) return 0
  if (w.length !== 1 && w.length !== 5) throw Error('Invalid forecast weights')
  const dx = ball.x - self.x, dy = ball.y - self.y
  const d = Math.hypot(dx, dy)
  const u = ball.vx - self.vx, v = ball.vy - self.vy
  const closing = -(dx * u + dy * v) / (d || 1)
  const across = Math.abs(dx * v - dy * u) / (d || 1)
  const inputs = [1, d / 2, Math.hypot(ball.vx, ball.vy) / 2, closing / 2, across / 2]
  return Math.max(0, Math.min(.8, w.reduce((s, a, i) => s + a * inputs[i], 0)))
}

// A single attacker going towards +x. Scale distances in metres and speeds in m/s.
export function features(belief: Belief, forecast?: number[]) {
  const { self: p, ball, recovering } = belief
  const ahead = lookAhead(belief, forecast)
  const b = ball && ahead ? { ...ball, ...roll(ball, ahead) } : ball
  const side = sin(p.facing)
  return [
    (field.length / 2 - p.x) / 8, b ? b.y / Math.max(2, field.length / 2 - b.x) : 0,
    p.vx / 4, p.vy / 2, side, b ? b.x - p.x - OFFSET : 0, b ? (b.y - p.y) * 2 : 0,
    b?.vx ?? 0, b?.vy ?? 0, b?.age ?? 1, Number(!!recovering),
    b ? atan2(b.y - p.y, b.x - p.x) : 0, b ? 2 * (b.y - (p.y + OFFSET * side)) : 0
  ]
}

// Reflect the field about its long axis. Both views use the same weights.
const mirror = [1, -1, 1, -1, -1, 1, -1, 1, -1, 1, 1, -1, -1]
export function predict(actor: Actor, x: number[]): Command {
  function dense(input: number[], weight: number[][], bias: number[]) {
    return weight.map((row, i) => row.reduce((v, w, j) => v + w * input[j], bias[i]))
  }
  function forward(input: number[]) {
    const h = dense(input, actor.hidden, actor.bias).map(Math.tanh)
    return dense(h, actor.output, actor.offset)
  }
  const a = forward(x), b = forward(x.map((v, j) => v * mirror[j]))
  return a.map((v, j) => (v + [1, -1, -1, 1][j] * b[j]) / 2)
}

// Body-relative displacement in pitch axes. No target auto-snaps to the ball.
export function command({ self }: Belief, raw: Command): Intent {
  if (raw.length !== 4 || !raw.every(Number.isFinite)) throw Error('Invalid network output')
  const [dx, dy, yaw, effort] = raw.map(Math.tanh)
  // The motor already caps the boot at 12 m/s. Keep the inspected request
  // inside the same range so it never promises a speed the leg cannot use.
  const swing = Math.min(12, Math.max(0, 6 + 7 * effort))
  return {
    action: swing ? 'shoot' : 'chase',
    target: { x: self.x + 2 * dx, y: self.y + 1.25 * dy },
    facing: 1.2 * yaw, swing, reason: 'Finishing study'
  }
}

// Both teams can run the same motor. Reflect only the observation fields
// the network uses. The result is a request in the original pitch axes.
export function finish(belief: Belief, actor: Actor): Intent {
  const { self: p, ball: b } = belief
  const view = p.team === 0 ? belief : {
    ...belief, self: { ...p, x: -p.x, vx: -p.vx, facing: Math.PI - p.facing },
    ball: b && { ...b, x: -b.x, vx: -b.vx }
  }
  const intent = command(view, predict(actor, features(view, actor.forecast)))
  if (p.team === 0) return intent
  return { ...intent, facing: Math.PI - intent.facing, target: { ...intent.target, x: -intent.target.x } }
}

// The intended target supplies the coordinate origin. The pitch and the
// other players are never transformed. Only the observed body and ball are.
export function finishAt(view: Belief, actor: Actor, aim: NonNullable<Intent['aim']>): Intent {
  const { self, ball } = view
  const relative = { ...view, self: { ...self, y: self.y - aim.y },
    ball: ball && { ...ball, y: ball.y - aim.y } }
  const intent = finish(relative, actor)
  return { ...intent, target: { ...intent.target, y: intent.target.y + aim.y }, aim }
}
