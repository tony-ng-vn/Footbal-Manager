// The release policy as a pure function of the observation, shared by the
// match module (release.ts) and the branching harness (oracle.ts).
import { categorical, check, forward, type Mlp } from '../../core/mlp.ts'
import type { Rng } from '../../core/rng.ts'
import { names, size } from './features.ts'

export const choices = ['go', 'delay', 'reconsider'] as const
export type Choice = typeof choices[number]
// A two or three threshold rule: wait while the lane is tight and the nearest
// sighted opponent is still at least `arrival` seconds from the ball.
export type Rule = { lane: number, arrival: number, wait?: number, defer?: 'delay' | 'reconsider' }
export type Params = {
  net?: Mlp // logits for go and delay, or go, delay and reconsider
  rule?: Rule
  kicks?: string[] // kicks the policy may defer, default passes only
  maxWait?: number // seconds. A wait this long must end with a swing, default 1
}

const WAITED = names.indexOf('waited'), LANE = names.indexOf('laneNow'), ARRIVAL = names.indexOf('rivalArrival')

export function prepare(params: Params | undefined) {
  const p = params ?? {}
  const net = p.net && check(p.net, size)
  const outputs = net ? net.layers.at(-1)!.b.length : 2
  if (outputs !== 2 && outputs !== 3) throw new RangeError('Expected logits for two or three choices')
  const kicks = new Set(p.kicks ?? ['pass'])
  const maxWait = p.maxWait ?? 1
  const { rule } = p
  return {
    outputs,
    active: !!(net || rule),
    eligible: (action: string) => kicks.has(action),
    // May this opportunity be deferred at all? A long wait must end.
    free: (obs: readonly number[]) => obs[WAITED] < maxWait - 1e-9,
    // Returns the index into `choices` and the log-probability of the sample.
    choose(obs: readonly number[], rng: Rng, explore: boolean) {
      if (net) return categorical(forward(net, obs), rng, explore)
      const { lane, arrival, wait = maxWait } = rule!
      const defer = obs[LANE] < lane && 3 * obs[ARRIVAL] > arrival && obs[WAITED] < wait - 1e-9
      return { choice: defer ? rule!.defer === 'reconsider' ? 2 : 1 : 0, logp: 0 }
    },
  }
}
