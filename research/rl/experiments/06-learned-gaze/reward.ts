// Team results only. Each choice of where to look is credited with what
// happened to its team until that player's next choice: +1 for a goal
// scored and -1 for a goal conceded. Optional small weights add direct
// receptions and turnovers, for and against, counted exactly as the shared
// match metrics count them. Nothing here rewards looking. `look` is an
// optional small cost for choosing anything other than straight ahead.
//
// `state` is a training-only input for the critic, taken from the true
// frame: it never reaches a player.
import { possessions, teamStats } from '../../../small-match/evaluation/events.ts'
import { byPlayer } from '../../core/decisions.ts'
import type { RewardContext } from '../../core/jobs.ts'

export const needsFrames = 'decisions'
type Weights = { direct?: number, turnover?: number, look?: number }

export function reward({ steps, events, frames, hz, params, seconds, env }: RewardContext) {
  const { direct = 0, turnover = 0, look = 0 } = (params ?? {}) as Weights
  // Value of each event to team 0. A goal event carries the scoring team.
  const valued: { time: number, value: number }[] = []
  const stats = [teamStats(), teamStats()], track = possessions(stats)
  let waiting = false
  for (const e of events) {
    if (!direct && !turnover) {
      if (e.kind === 'goal') valued.push({ time: e.time, value: e.team === 0 ? 1 : -1 })
      continue
    }
    const before = [stats[0].direct, stats[1].direct, stats[0].turnovers, stats[1].turnovers]
    track(e, waiting)
    if (e.kind === 'restart') waiting = true
    else if (e.kind === 'strike' || e.kind === 'touch') waiting = false
    let value = e.kind === 'goal' ? (e.team === 0 ? 1 : -1) : 0
    value += direct * ((stats[0].direct - before[0]) - (stats[1].direct - before[1]))
    value -= turnover * ((stats[0].turnovers - before[2]) - (stats[1].turnovers - before[3]))
    if (value) valued.push({ time: e.time, value })
  }
  const byAgent = byPlayer(steps)
  const rew = steps.map(() => 0)
  for (const list of byAgent.values()) {
    let at = 0
    list.forEach((i, n) => {
      const from = steps[i].tick / hz, to = n + 1 < list.length ? steps[list[n + 1]].tick / hz : Infinity
      while (at < valued.length && valued[at].time < from) at++
      let sum = 0, k = at
      for (; k < valued.length && valued[k].time < to; k++) sum += valued[k].value
      at = k
      rew[i] = (steps[i].team === 0 ? sum : -sum) - (look && steps[i].act[0] !== 0 ? look : 0)
    })
  }
  const first = frames![0].tick
  const length = frames![0].players.length
  const state = steps.map(s => {
    const f = frames![s.tick - first], before = frames![Math.max(0, s.tick - first - 1)]
    // Mirror so the learner always attacks +x. Team 0 attacks +x in 3v3 and
    // in the first half of 11v11, which is all a training opening covers.
    const m = s.team === 0 ? 1 : -1
    const scale = env === '3v3' ? 16 : 52.5
    const me = f.players.find(p => p.id === s.agent)!
    const out = [m * f.ball.x / scale, m * f.ball.y / scale, m * (f.ball.x - before.ball.x) * hz / 10,
      m * (f.ball.y - before.ball.y) * hz / 10, m * me.x / scale, m * me.y / scale,
      (f.score[s.team] - f.score[1 - s.team]) / 3, 1 - s.tick / hz / seconds, f.restart ? 1 : 0]
    for (const mine of [true, false]) for (let j = 0; j < length; j++) {
      const p = f.players[j]
      if ((p.team === s.team) === mine) out.push(m * p.x / scale, m * p.y / scale)
    }
    return out
  })
  return { rew, state }
}
