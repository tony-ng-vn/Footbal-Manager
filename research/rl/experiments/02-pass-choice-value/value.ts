// A learned correction to the on-ball option scores.
//
// The hand-written brain scores every shot, carry and pass as
// `benefit - cost - 5 * risk` and plays the best one. This module wraps the
// `value` hook, which supplies `benefit`: it returns the hand-written benefit
// plus a small network of features taken from the player's private belief.
// With zero weights the match is the baseline match, byte for byte.
//
// The first layer may be the only layer. Then the weights are the
// explanation: one number per named feature, in units of option score.
import { check, forward, gaussian, type Mlp } from '../../core/mlp.ts'
import type { ModuleFactory } from '../../core/spec.ts'
import type { Belief, Direction, Pitch, Point } from '../../../../src/small-match/model.ts'

type Seen = Belief['others'][number]
type Option = { action: string, aim: Point }
type Facts = { base: number, metres: number, arrival: Point, seconds: number, receiver?: Seen }

// One row per input. `kind` is the option the input belongs to: an input is
// zero for every other kind, so each weight reads as "how much more this
// player values a <kind> when <feature> is high".
export const inputs = [
  { kind: 'shoot', name: 'always', note: 'any shot' },
  { kind: 'shoot', name: 'pressure', note: 'an opponent is on the ball carrier' },
  { kind: 'shoot', name: 'near goal', note: 'the ball is close to the goal' },
  { kind: 'shoot', name: 'open lane', note: 'no remembered opponent near the shot line' },
  { kind: 'shoot', name: 'square on', note: 'the ball is in front of goal, not wide of it' },
  { kind: 'pass', name: 'always', note: 'any pass' },
  { kind: 'pass', name: 'pressure', note: 'an opponent is on the ball carrier' },
  { kind: 'pass', name: 'near goal', note: 'the ball is close to the goal' },
  { kind: 'pass', name: 'progress', note: 'the pass ends closer to goal (per 5 m)' },
  { kind: 'pass', name: 'open lane', note: 'no remembered opponent near the pass line' },
  { kind: 'pass', name: 'space', note: 'room around the arrival point' },
  { kind: 'pass', name: 'length', note: 'pass distance (per 10 m)' },
  { kind: 'pass', name: 'stale look', note: 'the receiver was last seen up to 0.6 s ago' },
  { kind: 'carry', name: 'progress', note: 'the touch ends closer to goal (per 5 m)' },
  { kind: 'carry', name: 'open lane', note: 'no remembered opponent near the touch line' },
  { kind: 'carry', name: 'space', note: 'room around where the touch ends' },
  // Added for round 4. The hand-written score already charges 0.55 per
  // radian of turn round the ball. These let the learned part change that
  // price, so a large bonus for a shot cannot hide what the shot costs to set up.
  { kind: 'shoot', name: 'turn needed', note: 'how far the player must turn round the ball to play it (per radian)' },
  { kind: 'pass', name: 'turn needed', note: 'how far the player must turn round the ball to play it (per radian)' },
  { kind: 'carry', name: 'turn needed', note: 'how far the player must turn round the ball to play it (per radian)' },
] as const
export const size = inputs.length
export const legacy = 16 // rounds 1 to 3 used the first 16 inputs. Their weights still load and play the same

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const unit = (x: number) => Math.max(0, Math.min(1, x))

// Metres from a point to the nearest remembered opponent. An old sighting
// could have moved, so it counts as closer by 2 m per second of age.
function free(rivals: readonly Seen[], at: Point, cap: number) {
  let best = cap
  for (const p of rivals) best = Math.min(best, Math.max(0, distance(at, p) - 2 * p.age))
  return best
}
// The same along a straight ball path.
function lane(rivals: readonly Seen[], from: Point, to: Point, cap: number) {
  const dx = to.x - from.x, dy = to.y - from.y, length2 = dx * dx + dy * dy || 1
  let best = cap
  for (const p of rivals) {
    const t = unit(((p.x - from.x) * dx + (p.y - from.y) * dy) / length2)
    best = Math.min(best, Math.max(0, Math.hypot(p.x - from.x - t * dx, p.y - from.y - t * dy) - 2 * p.age))
  }
  return best
}

// Everything here comes from the belief handed to the hook. Distances are
// in metres from the attacked goal, so the same numbers mean the same thing
// on a small and a full pitch.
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
  // The angle the hand-written cost prices: from the player's line to the ball to the ball's line to the aim. Free at a dead ball.
  const self = belief.self
  const swing = Math.atan2(option.aim.y - ball.y, option.aim.x - ball.x) - Math.atan2(ball.y - self.y, ball.x - self.x)
  const turn = belief.restart ? 0 : Math.abs(Math.atan2(Math.sin(swing), Math.cos(swing)))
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

export type Params = {
  net?: Mlp // inputs -> 1. Absent or all zero: the hand-written score, unchanged
  std?: number // exploration noise on each option's score while collecting
  scale?: number // multiplies the correction, default 1
  // Apply the correction in open play only. At a kick-off, kick-in, corner or goal kick the hand-written score is
  // returned unchanged. Added after watching games: without it the team learns to shoot straight from the kick-off
  // into the unguarded 3v3 goal, which says nothing about choosing a pass.
  openPlay?: boolean
}

export const create: ModuleFactory = (params: Params | undefined, ctx) => {
  const net = params?.net && check(params.net, undefined, 1)
  const width = net?.layers[0].w[0].length
  if (net && width !== size && width !== legacy) throw new RangeError(`Expected ${size} or ${legacy} inputs, found ${width}`)
  const std = params?.std ?? 0, scale = params?.scale ?? 1, openPlay = params?.openPlay === true
  const before = ctx.base.options.value
  return {
    value(belief, option, facts) {
      const base = before ? before(belief, option, facts) : facts.base
      if (!net || (openPlay && belief.restart)) return base
      const obs = features(belief, option, facts, ctx.sign, ctx.pitch)
      const mean = forward(net, obs)
      if (!(std > 0) || !ctx.explore) return base + scale * mean[0]
      const { act, logp } = gaussian(mean, std, ctx.rng, true)
      ctx.record({ agent: belief.self.id, tick: belief.tick, obs, act, logp })
      return base + scale * act[0]
    },
  }
}
