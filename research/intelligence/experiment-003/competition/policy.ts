import { OFFSET, type Observation } from '../../../../src/possession.ts'
import { timingInput } from '../../../../src/stopping.ts'
import calibration from '../../stopping/results/policy.json' with { type: 'json' }

// In this opening the player nearest the ball on the attacking team is #8.
// Re-express the defender's own sighting in the same frame, without a world,
// a schedule, an opponent policy or a seed.
export function features(seen: Observation) {
  if (seen.others.some(p => p.team === seen.self.team)) return timingInput(seen)
  const distance = (p: Observation['self']) => Math.hypot(p.x - seen.position.x, p.y - seen.position.y)
  const [passer, receiver] = [...seen.others].sort((a, b) => distance(a) - distance(b))
  return timingInput({ ...seen, self: passer, others: [receiver, seen.self] })
}

export type Policy = { cuts: number[], ticks: number[] }

// Same immediate constant-velocity projection as Experiment 002. Only the
// open-lane pace table is used. No learned weights or outcome labels.
export function projection(x: number[]) {
  const [, distance, along, across, vx, vy] = x
  const pace = calibration.pace
  const d = distance * 3
  const j = pace.findIndex(p => p[0] >= d)
  const [d0, t0, speed] = pace[j < 0 ? pace.length - 1 : Math.max(0, j - 1)]
  const kick = j <= 0 ? t0 : t0 + (d - d0) * (pace[j][1] - t0) / (pace[j][0] - d0)
  const reach = 1 - OFFSET / Math.hypot(20 * along, 8 * across)
  const arrival = (speed * kick + 20 * along * reach) / (speed - 6 * vx)
  return 8 * across * reach + 6 * vy * arrival
}

export function ticks(policy: Policy, x: number[]) {
  const gap = projection(x)
  const bin = policy.cuts.findIndex(cut => gap <= cut)
  return policy.ticks[bin < 0 ? policy.cuts.length : bin]
}

export const decide = (policy: Policy, seen: Observation) => ticks(policy, features(seen))
