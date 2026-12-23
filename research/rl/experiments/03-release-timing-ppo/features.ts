// Inputs for the release decision. Everything here comes from the belief the
// hook is handed, the kick the player is about to start, the direction its
// team attacks and its own short memory of the previous look. No world state,
// no other player's memory, no match clock, no seed.
import { features as study } from '../../../small-match/release/policy.ts'
import { arrival } from '../../../../src/small-match/perception/reach.ts'
import type { Belief, Intent, Pitch } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'

// One player's memory of its own recent release decisions.
export type Wait = {
  since: number // tick of the first deferral in the current wait
  last: number // tick of the previous opportunity
  deferred: boolean // the previous opportunity was deferred
  reach: number // seconds until the nearest sighted opponent could arrive, at the previous look
  lane: number // clearance of the passing lane at the previous look (study units)
  count: number // deferrals in the current wait
}
export const blank = (): Wait => ({ since: -1, last: -1000, deferred: false, reach: 0, lane: 0, count: 0 })

export const names = [
  // The earlier study's body features (13) and context features (15).
  'ballAhead', 'ballAcross', 'closingAlong', 'closingAcross', 'acrossSoon', 'aheadSoon', 'sinFacing', 'cosFacing',
  'ballAlong', 'ballSide', 'swing', 'aimDistance', 'justTouched',
  'pressure', 'rivals', 'nearNow', 'laneNow', 'endNow', 'nearSoon', 'laneSoon', 'endSoon', 'nearTrend', 'laneTrend',
  'endTrend', 'mateOffAim', 'mateAge', 'mateAlong', 'mateAcross',
  // Added here: the kind of kick, where on the pitch, how long this player has
  // already waited, how soon an opponent can arrive and what changed since the last look.
  'isPass', 'isShoot', 'isCarry', 'progress', 'wide', 'goalDistance', 'waited', 'rivalArrival',
  'secondLook', 'arrivalChange', 'laneChange',
] as const
export const size = names.length
const LANE = names.indexOf('laneNow')

// Is this opportunity part of a wait that is still going on?
const continuing = (wait: Wait, tick: number) => wait.deferred && tick - wait.last <= 10

export function observe(view: Belief, plan: Intent, sign: number, pitch: Pitch, wait: Wait): number[] {
  // The study's features are written for a pass. They only read the aim, the
  // swing and the requested facing, which every kick has.
  const { body, context } = study(view, { ...plan, action: 'pass' })
  const ball = view.ball!
  let reach = 3
  for (const p of view.others) if (p.team !== view.self.team) reach = Math.min(reach, arrival(p, ball) + p.age)
  const waited = continuing(wait, view.tick) ? Math.min(2, (view.tick - wait.since) / TICK_HZ) : 0
  const second = view.tick - wait.last <= 5
  const lane = context[LANE - body.length]
  return [...body, ...context,
    +(plan.action === 'pass'), +(plan.action === 'shoot'), +(plan.action === 'carry'),
    sign * ball.x / (pitch.length / 2), Math.abs(ball.y) / (pitch.width / 2),
    Math.hypot(sign * pitch.length / 2 - ball.x, ball.y) / pitch.length,
    waited, reach / 3,
    +second, second ? 4 * (reach - wait.reach) : 0, second ? 4 * (lane - wait.lane) : 0]
}

// Call once per real decision, after choosing. `deferred` is any choice but go.
export function remember(wait: Wait, tick: number, obs: readonly number[], deferred: boolean) {
  if (!deferred) wait.count = 0
  else if (continuing(wait, tick)) wait.count++
  else { wait.since = tick; wait.count = 1 }
  wait.deferred = deferred
  wait.last = tick
  wait.reach = 3 * obs[names.indexOf('rivalArrival')]
  wait.lane = obs[LANE]
}
