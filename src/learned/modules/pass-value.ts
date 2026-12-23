// 02 · A learned correction to the on-ball option scores (the `value` hook).
// The hand-written brain scores every shot, carry and pass and plays the best.
// This adds a small network of features from the player's private belief to
// the hand-written benefit. Port of research/rl/experiments/02-pass-choice-value/value.ts.
import type { Belief, Direction, Pitch, Point } from '../../small-match/model.ts'
import { check, forward, type Mlp } from '../mlp.ts'
import { atan2, cos, sin } from '../math.ts'
import type { Factory } from '../types.ts'

type Seen = Belief['others'][number]
type Option = { action: string, aim: Point }
type Facts = { base: number, metres: number, arrival: Point, seconds: number, receiver?: Seen }

export const size = 19
export const legacy = 16 // the frozen policy reads the first 16 inputs

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const unit = (x: number) => Math.max(0, Math.min(1, x))

function free(rivals: readonly Seen[], at: Point, cap: number) {
  let best = cap
  for (const p of rivals) best = Math.min(best, Math.max(0, distance(at, p) - 2 * p.age))
  return best
}
function lane(rivals: readonly Seen[], from: Point, to: Point, cap: number) {
  const dx = to.x - from.x, dy = to.y - from.y, length2 = dx * dx + dy * dy || 1
  let best = cap
  for (const p of rivals) {
    const t = unit(((p.x - from.x) * dx + (p.y - from.y) * dy) / length2)
    best = Math.min(best, Math.max(0, Math.hypot(p.x - from.x - t * dx, p.y - from.y - t * dy) - 2 * p.age))
  }
  return best
}

export function features(belief: Belief, option: Option, facts: Facts, sign: Direction, pitch: Pitch): number[] {
  const x = new Array<number>(size).fill(0)
  const ball = belief.ball
  if (!ball) return x
  const team = belief.self.team
  const rivals = belief.others.filter(p => p.team !== team)
  const goal = { x: sign * pitch.length / 2, y: 0 }
  const range = distance(ball, goal)
  const pressure = 1 - free(rivals, ball, 4) / 4
  const near = unit(1 - range / 30)
  const self = belief.self
  const swing = atan2(option.aim.y - ball.y, option.aim.x - ball.x) - atan2(ball.y - self.y, ball.x - self.x)
  const turn = belief.restart ? 0 : Math.abs(atan2(sin(swing), cos(swing)))
  if (option.action === 'shoot') {
    x[0] = 1
    x[1] = pressure
    x[2] = near
    x[3] = lane(rivals, ball, option.aim, 3) / 3
    x[4] = Math.abs(goal.x - ball.x) / (range || 1)
    x[16] = turn
  } else if (option.action === 'pass') {
    const end = facts.arrival
    x[5] = 1
    x[6] = pressure
    x[7] = near
    x[8] = Math.max(-2, Math.min(3, (range - distance(end, goal)) / 5))
    x[9] = lane(rivals, ball, end, 3) / 3
    x[10] = free(rivals, end, 6) / 6
    x[11] = Math.min(3, facts.metres / 10)
    x[12] = Math.min(1, (facts.receiver?.age ?? 0) / .6)
    x[17] = turn
  } else {
    const end = facts.arrival
    x[13] = Math.max(-2, Math.min(3, (range - distance(end, goal)) / 5))
    x[14] = lane(rivals, ball, end, 3) / 3
    x[15] = free(rivals, end, 6) / 6
    x[18] = turn
  }
  return x
}

export type Params = { net?: Mlp, std?: number, scale?: number, openPlay?: boolean }

export const create: Factory = (params: Params | undefined, ctx) => {
  const net = params?.net && check(params.net, undefined, 1)
  const width = net?.layers[0].w[0].length
  if (net && width !== size && width !== legacy) throw new RangeError(`Expected ${size} or ${legacy} inputs, found ${width}`)
  const scale = params?.scale ?? 1, openPlay = params?.openPlay === true
  const before = ctx.base.options.value
  return {
    value(belief, option, facts) {
      const base = before ? before(belief, option, facts) : facts.base
      if (!net || (openPlay && belief.restart)) return base
      // Evaluation plays the network's output; `std` is exploration noise for training only.
      return base + scale * forward(net, features(belief, option, facts, ctx.sign, ctx.pitch))[0]
    },
  }
}
