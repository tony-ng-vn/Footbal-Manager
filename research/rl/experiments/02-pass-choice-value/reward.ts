// Reward for the policy-gradient variant: what happened to the team in the
// ten seconds after a decision. +1 for each goal scored and -1 for each goal
// conceded inside that window. It runs after the match on the recorded
// goal events. Every scored option is its own one-step episode, so nothing
// is bootstrapped from a later decision.
import type { RewardContext } from '../../core/jobs.ts'

export function reward({ steps, events, hz, params }: RewardContext) {
  const horizon = (params as { horizon?: number } | undefined)?.horizon ?? 10
  const goals = events.filter(e => e.kind === 'goal')
  const rew = steps.map(s => {
    const from = s.tick / hz
    let r = 0
    for (const g of goals) if (g.time > from && g.time <= from + horizon) r += g.team === s.team ? 1 : -1
    return r
  })
  return { rew, done: steps.map(() => 1) }
}
