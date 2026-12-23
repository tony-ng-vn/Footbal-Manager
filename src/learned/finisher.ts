// The learned finisher from research/rl/experiments/07-finishing-vs-keeper:
// a correction to the request the hand-written player already makes (where
// to step, where to face, how hard to swing). It reads the player's private
// belief, that request and its own body: the swing already on its boot and
// its stride phase. A zero correction is exactly the hand-written player.
//
// It is active while the player's own plan is a shot at goal in open play,
// the rule of the experiment's 3v3 transfer check, and never for a keeper.
// Arithmetic follows forward.ts operation for operation.
import { cos, sin } from '../small-match/angles.ts'
import type { MatchState, simulate } from '../small-match/engine.ts'
type Branch = NonNullable<Parameters<typeof simulate>[1]>
import { makeBrain } from '../small-match/player.ts'
import type { Belief, Boot, Brain, Direction, Intent, Pitch, Support } from '../small-match/model.ts'
import type { BrainOptions } from '../eleven/decisions.ts'
import { check, forward, mean as head, type Mlp } from './mlp.ts'
import { tanh } from './math.ts'

export const OBS = 34, BODY = 3, ACT = 4
export const period = 4 // one correction every four observations (200 ms), held in between
export const reach = { step: 1.5, turn: .5 }
export const mirrorObs = [1, -1, 1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, 1, -1, 1, -1, 1, 1, -1, 1]
export const mirrorAct = [1, -1, -1, 1]
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))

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

// The policy is the average of itself and its reflection about the long axis.
export function mean(net: Mlp, obs: readonly number[]): number[] {
  const a = forward(net, obs), b = forward(net, obs.map((v, i) => v * (mirrorObs[i] ?? 1)))
  return a.map((v, i) => (v + mirrorAct[i] * b[i]) / 2)
}

export function adjust(base: Intent, raw: readonly number[], sign: Direction): Intent {
  const [dx, dy, turn, power] = raw.map(v => tanh(v))
  if (!dx && !dy && !turn && !power) return base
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

export type Params = { net: Mlp, std?: number | number[] }
type Decide = ReturnType<Brain>
export type Setting = { pitch: Pitch, sign: Direction, body: (id: string) => Boot | undefined }

// Two halves of one wrapper: `record` sees the belief the brain decided on,
// `wrap` corrects the brain's request. Give `record` to the brain's options.
export function finisher(params: Params, { pitch, sign, body }: Setting) {
  const width = params?.net?.layers?.[0]?.w[0]?.length
  const own = width === OBS + BODY
  const net = check(params.net, own ? OBS + BODY : OBS, ACT)
  const std = params.std ?? .3
  let view: Belief | undefined
  const goal = sign * pitch.length / 2
  return {
    record(belief: Belief) { view = belief },
    wrap(decide: Decide): Decide {
      let held: number[] | undefined, since = 0
      return sight => {
        const base = decide(sight)
        const belief = view!
        if (belief.self.keeper || base.aim?.x !== goal || belief.restart || !belief.ball) {
          held = undefined
          return base
        }
        if (!held || belief.tick - since >= period) {
          const obs = features(belief, base, pitch, sign)
          if (own) {
            // Half a stride cycle is one foot's support, whichever foot it is.
            const phase = body(belief.self.id)?.phase ?? 0
            obs.push((sight.bootSwing ?? 0) / 12, cos(2 * phase), sin(2 * phase))
          }
          if (!obs.every(Number.isFinite)) throw new RangeError('Non-finite observation')
          held = head(mean(net, obs), std)
          since = belief.tick
        }
        return adjust(base, held, sign)
      }
    },
  }
}

// A brain with the finisher around it, for formats that build brains directly.
export function finisherBrain(params: Params, built: { support: Support, options: BrainOptions }, setting: Setting): Decide {
  const f = finisher(params, setting)
  const before = built.options.record
  const decide = makeBrain(built.support, { ...built.options, record: (b, i) => { before?.(b, i); f.record(b) } })()
  return f.wrap(decide)
}

// Each player's own boot as the motor last left it, read before the players
// decide. A body sense: it never changes the state it reads.
export function bodySense() {
  let state: Pick<MatchState, 'players' | 'boots'> | undefined
  return {
    branch: { before(s: MatchState) { state = s } } as Branch,
    boot(id: string): Boot | undefined {
      const i = state?.players.findIndex(p => p.id === id) ?? -1
      return i < 0 ? undefined : state!.boots[i]
    },
  }
}
