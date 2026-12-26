// Reward and the training-only critic input for the off-ball policy.
//
// Reward: +1 to every recording teammate when their team scores and -1 when
// it concedes, placed on each player's last decision before the goal. A goal
// ends that player's episode, because the kickoff that follows resets
// everyone. Nothing else is rewarded unless `params.shots` is set, which
// adds that many goals' worth for each shot taken and removes it for each
// shot faced (pre-registered shaping, off by default).
//
// `state` is the true match state at each decision: clock, ball and all
// players. Only the critic reads it, and only during training. The actor
// never does.
import type { Runner } from '../../../../src/small-match/model.ts'
import { byPlayer } from '../../core/decisions.ts'
import type { RewardContext } from '../../core/jobs.ts'

export const needsFrames = 'decisions'
export const STATE = 34

export function reward({ steps, events, frames, seconds, hz, params, result }: RewardContext) {
  const shots = (params as { shots?: number } | undefined)?.shots ?? 0
  const rew = steps.map(() => 0), done = steps.map(() => 0)
  // Each agent's decisions in time order.
  const byAgent = byPlayer(steps)
  const lastBefore = (list: number[], tick: number) => {
    let lo = 0, hi = list.length - 1, at = -1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (steps[list[mid]].tick <= tick) { at = mid; lo = mid + 1 } else hi = mid - 1
    }
    return at < 0 ? undefined : list[at]
  }
  for (const e of events) {
    const goal = e.kind === 'goal', shot = shots && e.kind === 'strike' && e.action === 'shoot'
    if (!goal && !shot) continue
    const tick = Math.floor(e.time * hz + 1e-9)
    for (const list of byAgent.values()) {
      const i = lastBefore(list, tick)
      if (i === undefined) continue
      const mine = steps[i].team === e.team ? 1 : -1
      if (goal) { rew[i] += mine; done[i] = 1 } else rew[i] += shots * mine
    }
  }
  for (const list of byAgent.values()) done[list.at(-1)!] = 1

  const { pitch } = result, hl = pitch.length / 2, hw = pitch.width / 2, total = seconds * hz
  const state = steps.map(s => {
    const f = frames![s.tick]
    if (!f || f.tick !== s.tick) throw new Error('No frame for decision tick ' + s.tick)
    const sign = s.team === 0 ? 1 : -1
    const before = frames![s.tick - 1] ?? f
    const players: readonly Runner[] = f.players
    const me = players.find(p => p.id === s.agent)!
    const holder = f.control === undefined ? undefined : f.players.find(p => p.id === f.control)
    const out = [
      1 - s.tick / total,
      sign * f.ball.x / hl, sign * f.ball.y / hw, f.ball.z,
      sign * (f.ball.x - before.ball.x) * hz / 10, sign * (f.ball.y - before.ball.y) * hz / 10,
      holder ? (holder.team === s.team ? 1 : -1) : 0,
      holder?.id === s.agent ? 1 : 0,
      f.restart ? (f.restart.team === s.team ? 1 : -1) : 0,
      Math.hypot(f.ball.x - me.x, f.ball.y - me.y) / 10,
    ]
    // Me first, then my teammates, then the opponents, each by shirt number.
    const append = (p: Runner) => out.push(sign * p.x / hl, sign * p.y / hw, sign * p.vx / 6, sign * p.vy / 6)
    append(me)
    for (const p of players) if (p.team === s.team && p !== me) append(p)
    for (const p of players) if (p.team !== s.team) append(p)
    while (out.length < STATE) out.push(0)
    if (out.length > STATE) out.length = STATE
    return out
  })
  return { rew, done, state }
}
