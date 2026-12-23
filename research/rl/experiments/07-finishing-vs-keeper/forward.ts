// The learned forward: a correction to the request the hand-written player
// already makes. It reads the player's private belief and that request, and
// returns the same kind of request (where to step, where to face, how hard to
// swing). A zero correction is exactly the hand-written player.
// Research only. Nothing under src/ imports this file.
import { cos, sin } from '../../../../src/small-match/angles.ts'
import type { Belief, Brain, Direction, Intent, Pitch } from '../../../../src/small-match/model.ts'
import { check, forward, gaussian, type Mlp } from '../../core/mlp.ts'
import type { Rng } from '../../core/rng.ts'

export const OBS = 34, ACT = 4
// A policy may also take three inputs from the player's own body: the swing
// speed already on its boot and where its stride is. Its first layer is then
// OBS + BODY wide. Reflecting the pitch leaves these three unchanged.
export const BODY = 3
export const period = 4 // one correction every four observations (200 ms), held in between
// Largest corrections: metres of body target, radians of facing.
export const reach = { step: 1.5, turn: .5 }

// Reflecting the pitch about its long axis flips these inputs and outputs.
// The policy is the average of itself and its reflection, so a chance on the
// left and its mirror image on the right get mirrored requests.
export const mirrorObs = [1, -1, 1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, 1, -1, 1, -1, 1, 1, -1, 1]
export const mirrorAct = [1, -1, -1, 1]

const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))

// Everything is expressed for a player attacking +x, in metres and m/s
// scaled to about one. Only the belief and the player's own request are read.
export function features(belief: Belief, base: Intent, pitch: Pitch, sign: Direction): number[] {
  const { self, ball, others } = belief
  const goal = pitch.length / 2
  const X = (x: number) => sign * x, depth = (x: number) => goal - sign * x
  const keeper = others.find(p => p.team !== self.team && p.keeper)
  let marker: Belief['others'][number] | undefined, nearest = Infinity
  for (const p of others) {
    if (p.team === self.team || p.keeper) continue
    const d = Math.hypot(p.x - self.x, p.y - self.y) + 2 * p.age
    if (d < nearest) { nearest = d; marker = p }
  }
  const aimed = !!base.aim && base.aim.x === sign * goal
  return [
    depth(self.x) / 20, X(self.y) / 20, X(self.vx) / 6, X(self.vy) / 6, sign * cos(self.facing), sign * sin(self.facing),
    ball ? 1 : 0,
    ball ? clamp(X(ball.x - self.x) / 3, 2) : 0, ball ? clamp(X(ball.y - self.y) / 3, 2) : 0,
    ball ? X(ball.vx) / 6 : 0, ball ? X(ball.vy) / 6 : 0, ball ? Math.min(1, ball.age) : 1,
    ball ? depth(ball.x) / 20 : 0, ball ? X(ball.y) / 20 : 0,
    keeper ? 1 : 0,
    keeper ? depth(keeper.x) / 5 : 0, keeper ? X(keeper.y) / 4 : 0, keeper ? X(keeper.vx) / 6 : 0, keeper ? X(keeper.vy) / 6 : 0,
    marker ? 1 : 0,
    marker ? clamp(X(marker.x - self.x) / 5, 2) : 0, marker ? clamp(X(marker.y - self.y) / 5, 2) : 0,
    marker ? X(marker.vx) / 6 : 0, marker ? X(marker.vy) / 6 : 0,
    belief.recovering ? 1 : 0, belief.justTouched ? 1 : 0,
    clamp(X(base.target.x - self.x) / 2, 2), clamp(X(base.target.y - self.y) / 2, 2),
    sign * cos(base.facing), sign * sin(base.facing), base.swing / 12, base.action === 'shoot' ? 1 : 0,
    aimed ? X(base.aim!.y) / 4 : 0, aimed ? 1 : 0,
  ]
}

export function mean(net: Mlp, obs: readonly number[]): number[] {
  const a = forward(net, obs), b = forward(net, obs.map((v, i) => v * (mirrorObs[i] ?? 1)))
  return a.map((v, i) => (v + mirrorAct[i] * b[i]) / 2)
}

// Apply a raw correction to the hand-written request. Outputs are squashed,
// so no correction can ask for more than the motor accepts anyway.
export function adjust(base: Intent, raw: readonly number[], sign: Direction): Intent {
  const [dx, dy, turn, power] = raw.map(Math.tanh)
  if (!dx && !dy && !turn && !power) return base
  // Positive power moves the request towards a full swing, negative towards none.
  const swing = power >= 0 ? base.swing + (12 - base.swing) * power : base.swing * (1 + power)
  return {
    ...base,
    target: { x: base.target.x + sign * reach.step * dx, y: base.target.y + sign * reach.step * dy },
    facing: base.facing + reach.turn * turn,
    swing,
    // Only a label for the event log and the viewer. A hard swing is a shot.
    action: swing >= 6 ? 'shoot' : swing > 0 && base.swing === 0 ? 'carry' : swing === 0 && base.swing > 0 ? 'chase' : base.action,
  }
}

export type Step = { agent: string, tick: number, obs: number[], act: number[], logp: number }
export type Policy = { net: Mlp, std?: number | number[] }
export type Learner = { policy: Policy, pitch: Pitch, sign: Direction, explore?: boolean, rng?: Rng, record?: (step: Step) => void
  active?: (belief: Belief, base: Intent) => boolean
  stride?: (id: string) => number | undefined } // the player's own stride phase (rad), as the motor last left it

// Wrap one player's hand-written brain. `ordinary` must hand over the belief
// it decided on through `see`, so the correction reads the same private view.
export function learned(ordinary: (see: (belief: Belief) => void) => ReturnType<Brain>, learner: Learner): ReturnType<Brain> {
  const { policy, pitch, sign } = learner
  const body = policy.net.layers?.[0]?.w[0]?.length === OBS + BODY
  const net = check(policy.net, body ? OBS + BODY : OBS, ACT)
  let view: Belief | undefined
  const decide = ordinary(belief => { view = belief })
  let held: number[] | undefined, since = 0
  return sight => {
    const base = decide(sight)
    const belief = view!
    if (learner.active && !learner.active(belief, base)) {
      held = undefined
      return base
    }
    if (!held || belief.tick - since >= period) {
      const obs = features(belief, base, pitch, sign)
      if (body) {
        // Half a stride cycle is one foot's support, whichever foot it is.
        const phase = learner.stride?.(belief.self.id) ?? 0
        obs.push((sight.bootSwing ?? 0) / 12, cos(2 * phase), sin(2 * phase))
      }
      if (!obs.every(Number.isFinite)) throw new RangeError('Non-finite observation')
      const { act, logp } = gaussian(mean(net, obs), policy.std ?? .3, learner.rng!, !!learner.explore)
      learner.record?.({ agent: belief.self.id, tick: belief.tick, obs, act, logp })
      held = act
      since = belief.tick
    }
    return adjust(base, held, sign)
  }
}
