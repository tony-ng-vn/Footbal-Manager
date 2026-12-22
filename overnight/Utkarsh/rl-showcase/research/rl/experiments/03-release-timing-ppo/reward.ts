// Reward for the release policy, from physical events after the match.
// Registered weights: +1 for a goal, -1 for a goal conceded, +0.05 for a
// direct reception by a teammate, -0.1 for losing settled control to the other
// team. Waiting itself is never rewarded or penalized.
//
// A decision is credited with the team events between it and that player's
// next decision, discounted from the time of the decision so that the
// trainer's per-second discount continues it. A goal ends the episode: the
// kickoff that follows owes nothing to the earlier wait.
import { possessions, teamStats } from '../../../small-match/evaluation/events.ts'
import type { RewardContext } from '../../core/jobs.ts'

type Params = { goal?: number, direct?: number, turnover?: number, gamma?: number }

export function reward({ steps, events, hz, params }: RewardContext) {
  const { goal = 1, direct = .05, turnover = .1, gamma = .9 } = (params ?? {}) as Params
  // Team events with their value for each team, in time order.
  const stats = [teamStats(), teamStats()], track = possessions(stats)
  const moments: { time: number, value: [number, number], goal: boolean }[] = []
  let waiting = false
  for (const e of events) {
    const before = stats.map(s => [s.direct, s.turnovers])
    track(e, waiting)
    if (e.kind === 'restart') waiting = true
    else if (e.kind === 'strike' || e.kind === 'touch') waiting = false
    const value: [number, number] = [0, 0]
    if (e.kind === 'goal') { value[e.team] += goal; value[1 - e.team] -= goal }
    for (const team of [0, 1]) {
      value[team] += direct * (stats[team].direct - before[team][0]) - turnover * (stats[team].turnovers - before[team][1])
    }
    if (value[0] || value[1]) moments.push({ time: e.time, value, goal: e.kind === 'goal' })
  }
  const rew = steps.map(() => 0), done = steps.map(() => 0)
  const byAgent = new Map<string, number[]>()
  steps.forEach((s, i) => byAgent.set(s.agent, [...byAgent.get(s.agent) ?? [], i]))
  for (const rows of byAgent.values()) {
    let m = 0
    rows.forEach((i, k) => {
      const from = steps[i].tick / hz, to = k + 1 < rows.length ? steps[rows[k + 1]].tick / hz : Infinity
      while (m < moments.length && moments[m].time <= from) m++
      for (; m < moments.length && moments[m].time <= to; m++) {
        if (done[i]) continue // after the goal, nothing more belongs to this decision
        rew[i] += gamma ** (moments[m].time - from) * moments[m].value[steps[i].team]
        if (moments[m].goal) done[i] = 1
      }
    })
    done[rows.at(-1)!] = 1
  }
  return { rew, done }
}
