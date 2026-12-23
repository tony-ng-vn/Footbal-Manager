// Example reward: each agent's last decision receives its team's final goal
// difference. Rewards are computed after the match from the result, never
// inside a decision.
import type { RewardContext } from '../../core/jobs.ts'

export function reward({ steps, score }: RewardContext) {
  const last = new Map<string, number>()
  steps.forEach((s, i) => last.set(s.agent, i))
  return steps.map((s, i) => last.get(s.agent) === i ? score[s.team] - score[1 - s.team] : 0)
}
