// Learned off-ball positions as a correction to the hand-written support
// policy. The hand-written policy still chooses the target. A small shared
// network adds a bounded offset in the player's own attacking frame and
// holds it for several observations. With no network, or a network whose
// last layer is zero, the player is the hand-written player.
//
// The network reads only this player's private belief and the hand-written
// target computed from that belief. It never sees the true state, the score
// or the clock. The offset is applied in open play only: at a restart the
// laws place the players, so the hand-written restart position stands.
import { check, forward, gaussian, type Mlp } from '../../core/mlp.ts'
import type { Belief, ModuleFactory } from '../../core/spec.ts'
import type { Intent, Pitch } from '../../../../src/small-match/model.ts'

export const OBS = 36
// Observation entries that change sign when the pitch is mirrored across
// its long axis. The policy is made exactly mirror-symmetric with them.
export const LATERAL = [1, 3, 5, 7, 10, 12, 14, 18, 22, 26, 30, 34]

export type Params = {
  net?: Mlp
  std?: number // exploration noise on the raw command
  bound?: number // largest offset per axis in metres
  hold?: number // observations a sampled offset is kept
}

const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))

// Thirty-six numbers from one private belief, in the player's attacking
// frame (own goal at -x). Team 1 is rotated half a turn, so both teams see
// the same picture.
export function observe(belief: Belief, base: Intent, sign: number, pitch: Pitch): number[] {
  const { self, others } = belief
  const ball = belief.ball ?? { x: base.target.x, y: base.target.y, vx: 0, vy: 0, age: 1 }
  const hl = pitch.length / 2, hw = pitch.width / 2
  const obs = [
    sign * self.x / hl, sign * self.y / hw, sign * self.vx / 6, sign * self.vy / 6,
    sign * ball.x / hl, sign * ball.y / hw, sign * ball.vx / 10, sign * ball.vy / 10, Math.min(1, ball.age),
    clamp(sign * (ball.x - self.x) / 10, 3), clamp(sign * (ball.y - self.y) / 10, 3),
    clamp(sign * (base.target.x - self.x) / 5, 3), clamp(sign * (base.target.y - self.y) / 5, 3),
    sign * base.target.x / hl, sign * base.target.y / hw,
    base.action === 'support' ? 1 : -1,
  ]
  const d2 = (p: { x: number, y: number }, q: { x: number, y: number }) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2
  // Teammates nearest the ball first, opponents nearest me first. A player
  // out of memory is four zeros.
  const mates = others.filter(p => p.team === self.team).sort((a, b) => d2(a, ball) - d2(b, ball) || (a.id < b.id ? -1 : 1))
  const rivals = others.filter(p => p.team !== self.team).sort((a, b) => d2(a, self) - d2(b, self) || (a.id < b.id ? -1 : 1))
  for (const [list, count] of [[mates, 2], [rivals, 3]] as const) {
    for (let i = 0; i < count; i++) {
      const p = list[i]
      if (!p) obs.push(0, 0, 0, 0)
      else obs.push(1, clamp(sign * (p.x - self.x) / 10, 3), clamp(sign * (p.y - self.y) / 10, 3), Math.min(1, p.age / 1.5))
    }
  }
  return obs
}

// Mean command, exactly symmetric under a mirror of the pitch: the forward
// part is even and the lateral part is odd. train.py builds the same function.
export function command(net: Mlp, obs: readonly number[]): [number, number] {
  const mirrored = obs.slice()
  for (const i of LATERAL) mirrored[i] = -mirrored[i]
  const a = forward(net, obs), b = forward(net, mirrored)
  return [(a[0] + b[0]) / 2, (a[1] - b[1]) / 2]
}

export const create: ModuleFactory = (params: Params | undefined, ctx) => {
  const net = params?.net && check(params.net, OBS, 2)
  const std = params?.std ?? .4, bound = params?.bound ?? 3, hold = params?.hold ?? 8
  if (!(bound >= 0 && bound <= 6 && hold >= 1)) throw new RangeError('Invalid off-ball module settings')
  const { pitch, sign } = ctx
  let until = -1, forwardOffset = 0, lateralOffset = 0
  return {
    support(belief) {
      const base = ctx.base.support(belief)
      if (!net || base.action === 'scan' || belief.restart) return base
      if (belief.tick >= until) {
        const obs = observe(belief, base, sign, pitch)
        const { act, logp } = gaussian(command(net, obs), std, ctx.rng, ctx.explore)
        ctx.record({ agent: belief.self.id, tick: belief.tick, obs, act, logp })
        forwardOffset = bound * Math.tanh(act[0])
        lateralOffset = bound * Math.tanh(act[1])
        until = belief.tick + hold
      }
      if (!forwardOffset && !lateralOffset) return base
      // The same one-metre margin the hand-written policy keeps from the lines.
      return { ...base, target: {
        x: clamp(base.target.x + sign * forwardOffset, pitch.length / 2 - 1),
        y: clamp(base.target.y + sign * lateralOffset, pitch.width / 2 - 1),
      } }
    },
  }
}
