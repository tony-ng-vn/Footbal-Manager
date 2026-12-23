// Press or cover: a learned correction to one existing choice.
//
// The hand-written brain names one pursuer per side. When that pursuer is
// still running at a ball a rival already has, this module may hand back the
// team's own cover instruction instead of the chase. Nothing else changes:
// the same sensor, the same motor, the same support policy and the same ball.
// With no weights the module returns nothing and the match is the game's own.
import { atan2, cos, sin } from '../../../../src/small-match/angles.ts'
import type { Belief, Intent, Pitch, Support } from '../../../../src/small-match/model.ts'
import { intercept } from '../../../../src/small-match/player.ts'
import { check, forward, type Mlp } from '../../core/mlp.ts'
import type { ModuleFactory } from '../../core/spec.ts'

export const pressureRadius = 1.5 // metres from the ball that counts as a rival on it
export const inputs = 39

type Seen = Belief['others'][number]
type P = { x: number, y: number }
const dist = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y)
const clip = (x: number, limit = 1) => Math.max(-limit, Math.min(limit, x))

// The same eligible decision as research/small-match/pressing/choice.ts, read
// at the brain's `closeDown` hook. The brain calls that hook only for its
// side's first pursuer in live play, so what remains is: the ball and a rival
// on it are in current sight, the hand-written plan would be an uncommitted
// run at the ball (not a reception and not a kick approach), and the team's
// own support policy offers cover.
export function offer(view: Belief, support: Support): Intent | undefined {
  const { self, others, ball } = view
  if (!ball || ball.age !== 0 || view.restart) return
  const d = dist(self, ball), speed = Math.hypot(ball.vx, ball.vy)
  const bearing = atan2(ball.y - self.y, ball.x - self.x)
  const incoming = -(cos(bearing) * ball.vx + sin(bearing) * ball.vy)
  if (speed > 1.5 && incoming > .5 * speed) return // the brain would receive
  if (!(d > 2.4 || speed > 3)) return // the brain would pick a kick and approach it
  if (!others.some(p => p.team !== self.team && p.age === 0 && dist(p, ball) <= pressureRadius)) return
  const screen = support(view)
  return screen.action === 'cover' ? screen : undefined
}

// Thirty-nine numbers from the pursuer's private belief, in a frame where the
// own goal is at -x and the ball is on the +y side. `target` is the offered cover position. Remembered players enter
// with the age of their last sighting. Nobody unseen is filled in.
export function features(view: Belief, target: P, sign: number, pitch: Pitch): number[] {
  const { self, others } = view, ball = view.ball!
  const flip = ball.y >= 0 ? 1 : -1
  const goal = { x: -sign * pitch.length / 2, y: 0 }
  const ballGoal = dist(ball, goal)
  const toGoal = (p: P) => dist(p, goal) - ballGoal // negative: goal side of the ball
  const d = dist(self, ball) || 1e-6
  const ux = (ball.x - self.x) / d, uy = (ball.y - self.y) / d
  const gx = (goal.x - ball.x) / (ballGoal || 1e-6), gy = (goal.y - ball.y) / (ballGoal || 1e-6)
  const rivals = others.filter(p => p.team !== self.team).sort((a, b) => dist(a, ball) + 3 * a.age - dist(b, ball) - 3 * b.age)
  const mates = others.filter(p => p.team === self.team).sort((a, b) => dist(a, ball) - dist(b, ball))
  const on = rivals.find(p => p.age === 0 && dist(p, ball) <= pressureRadius) ?? rivals[0]
  const rest = rivals.filter(p => p !== on)
  const lane = (p: P) => {
    const x = p.x - ball.x, y = p.y - ball.y, along = x * gx + y * gy
    return along > 0 && along < ballGoal && Math.abs(x * gy - y * gx) <= pitch.goalWidth / 2 ? 1 : 0
  }
  const player = (p: Seen | undefined) => p
    ? [1, clip(p.age / 2), clip(dist(p, ball) / 16), clip(toGoal(p) / 16), lane(p)]
    : [0, 1, 1, 0, 0]
  const me = intercept(self, ball, pitch, false)
  return [
    clip(d / 8, 2), clip(Math.hypot(ball.vx, ball.vy) / 6, 2), clip(sign * ball.vx / 6, 2), clip(flip * ball.vy / 6, 2),
    clip(ballGoal / 16, 2), clip(sign * ball.x / (pitch.length / 2)), clip(flip * ball.y / (pitch.width / 2)),
    clip(toGoal(self) / 8, 2), clip(Math.hypot(self.vx, self.vy) / 6, 2), clip((self.vx * ux + self.vy * uy) / 6, 2),
    cos(self.facing - atan2(uy, ux)),
    on ? clip(dist(on, ball) / pressureRadius, 2) : 2, on ? clip(Math.hypot(on.vx, on.vy) / 6, 2) : 0,
    on ? clip((on.vx * gx + on.vy * gy) / 6, 2) : 0, on ? clip(toGoal(on) / pressureRadius, 2) : 0,
    clip(me.time / 2, 2),
    rivals.filter(p => p.age === 0 && dist(p, ball) <= pressureRadius).length / 2,
    ...player(mates[0]), ...player(mates[1]), ...player(rest[0]), ...player(rest[1]),
    clip(dist(self, target) / 8, 2), clip(dist(target, ball) / 8, 2),
  ]
}

export type Params = {
  mode?: 'chase' | 'cover' // fixed choices, for controls
  nets?: Mlp[] // each maps the features to an estimated gain from covering. Their mean decides
  threshold?: number // cover when the mean estimate exceeds this, default 0
}
export type Chooser = (obs: number[]) => boolean

export function chooser(params: Params | undefined): Chooser | undefined {
  if (params?.mode === 'cover') return () => true
  if (!params?.nets?.length || params.mode === 'chase') return
  const nets = params.nets.map(net => check(net, inputs, 1)), threshold = params.threshold ?? 0
  return obs => {
    let sum = 0
    for (const net of nets) sum += forward(net, obs)[0]
    return sum / nets.length > threshold
  }
}

export const create: ModuleFactory = (params: Params | undefined, ctx) => {
  const choose = chooser(params)
  if (!choose) return {}
  const base = ctx.base.options.closeDown, { support } = ctx.base
  return {
    closeDown(view) {
      // 3v3 has no hand-written closeDown, so the pursuer's run is the press.
      const press = base?.(view)
      if (ctx.env === '3v3') {
        const screen = offer(view, support)
        return screen && choose(features(view, screen.target, ctx.sign, ctx.pitch)) ? screen : press
      }
      // 11v11 already has a closeDown. The choice applies only when it presses.
      // Its support shape keeps private memory, so it is asked only once the
      // choice is to cover. Until then the cover position is the 3v3 default:
      // 42% of the way from the ball to the own goal.
      const ball = view.ball
      if (press?.action !== 'press' || !ball || ball.age !== 0) return press
      const goal = { x: -ctx.sign * ctx.pitch.length / 2, y: 0 }
      const proxy = { x: ball.x + .42 * (goal.x - ball.x), y: ball.y + .42 * (goal.y - ball.y) }
      if (!choose(features(view, proxy, ctx.sign, ctx.pitch))) return press
      const shape = support(view)
      return shape.action === 'cover' ? shape : press
    },
  }
}
