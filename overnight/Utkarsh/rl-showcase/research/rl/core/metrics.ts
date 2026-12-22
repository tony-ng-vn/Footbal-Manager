// Match metrics and exploit flags from the event stream, one frame at a
// time, so nothing has to be stored. Pass counting reuses the shared
// possession tracker from the 3v3 replay audit. Works for 3v3 and 11v11.
import { possessions, teamStats } from '../../small-match/evaluation/events.ts'
import type { MatchEvent, MatchFrame, Pitch, Team } from '../../../src/small-match/model.ts'

export type TeamMetrics = {
  goals: number, shots: number
  passes: number // powered pass strikes
  direct: number // teammate control within 2 s, first touch >= 2 m away, nobody in between
  openPasses: number, openDirect: number // the same two, excluding restarts
  completed: number // any teammate control after the pass (direct or via a deflection)
  intercepted: number
  turnovers: number // settled control lost to the other team
  recoveries: number // settled control won from the other team
  controls: number, touches: number, strikes: number, carries: number
  outs: number, restarts: number, offsides: number
  possession: number // share of controlled ticks held by this team (0..1)
  territory: number // mean ball position along own attack, -1 own goal .. +1 theirs
  finalThird: number // share of live ticks with the ball in the attacking third
}
// Physical red flags. A learned policy that raises these is probably
// exploiting contact physics rather than playing better football.
export type TeamFlags = {
  contactBursts: number // four of this team's or mixed contacts inside 0.1 s, counted once per burst start
  repeatStrikes: number // same player strikes again within 0.1 s
  concentrated: string[] // a player with over 75% of at least 20 team contacts
  outside: number // furthest any runner went beyond the pitch, metres (audit fails above 1.5)
}

const epsilon = 1e-8

export function collector(pitch: Pitch) {
  const stats = [teamStats(), teamStats()]
  const track = possessions(stats)
  const extra = [0, 1].map(() => ({ carries: 0, offsides: 0, held: 0, live: 0, territory: 0, third: 0, bursts: 0, outside: 0 }))
  const contacts = [new Map<string, number>(), new Map<string, number>()]
  const lastStrike = new Map<string, number>()
  const recent: { time: number, team: Team }[] = []
  let waiting = false, controlled = 0
  const teamOf = new Map<string, Team>()

  return {
    // `sign0` is the direction team 0 attacks in this frame (+1 or -1).
    frame(f: MatchFrame, sign0: 1 | -1 = 1) {
      if (!teamOf.size) for (const p of f.players) teamOf.set(p.id, p.team)
      for (const p of f.players) {
        const out = Math.max(Math.abs(p.x) - pitch.length / 2, Math.abs(p.y) - pitch.width / 2)
        if (out > extra[p.team].outside) extra[p.team].outside = out
      }
      if (f.restart) return
      const progress = sign0 * f.ball.x / (pitch.length / 2)
      for (const team of [0, 1] as const) {
        const mine = team === 0 ? progress : -progress
        extra[team].live++
        extra[team].territory += mine
        if (mine > 1 / 3) extra[team].third++
      }
      const holder = f.control === undefined ? undefined : teamOf.get(f.control)
      if (holder !== undefined) { extra[holder].held++; controlled++ }
    },
    events(list: readonly MatchEvent[]) {
      for (const e of list) {
        const team = stats[e.team]
        track(e, waiting)
        if (e.kind === 'goal') team.goals++
        else if (e.kind === 'out') team.outs++
        else if (e.kind === 'restart') { team.restarts++; waiting = true; recent.length = 0; lastStrike.clear() }
        else if (e.kind === 'offside') extra[e.team].offsides++
        else if (e.kind === 'control') team.controls++
        else if (e.kind === 'strike' || e.kind === 'touch') {
          waiting = false
          const id = e.player!
          contacts[e.team].set(id, 1 + (contacts[e.team].get(id) ?? 0))
          while (recent.length && e.time - recent[0].time > .1 + epsilon) recent.shift()
          recent.push({ time: e.time, team: e.team })
          if (recent.length === 4) for (const t of new Set(recent.map(r => r.team))) extra[t].bursts++
          if (e.kind === 'touch') { team.touches++; continue }
          team.strikes++
          if (e.time - (lastStrike.get(id) ?? -Infinity) <= .1 + epsilon) team.repeatStrikes++
          lastStrike.set(id, e.time)
          if (e.action === 'shoot') team.shots++
          else if (e.action === 'carry') extra[e.team].carries++
        }
      }
    },
    result(): { metrics: [TeamMetrics, TeamMetrics], flags: [TeamFlags, TeamFlags] } {
      const metrics = [0, 1].map(i => {
        const s = stats[i], x = extra[i]
        return {
          goals: s.goals, shots: s.shots, passes: s.passes, direct: s.direct, openPasses: s.openPasses,
          openDirect: s.openDirect, completed: s.direct + s.recoveries, intercepted: s.intercepted,
          turnovers: s.turnovers, recoveries: stats[1 - i].turnovers, controls: s.controls, touches: s.touches,
          strikes: s.strikes, carries: x.carries, outs: s.outs, restarts: s.restarts, offsides: x.offsides,
          possession: controlled ? x.held / controlled : .5,
          territory: x.live ? x.territory / x.live : 0, finalThird: x.live ? x.third / x.live : 0,
        }
      }) as [TeamMetrics, TeamMetrics]
      const flags = [0, 1].map(i => {
        const total = stats[i].touches + stats[i].strikes
        return {
          contactBursts: extra[i].bursts, repeatStrikes: stats[i].repeatStrikes,
          concentrated: total < 20 ? [] : [...contacts[i]].filter(([, n]) => n > .75 * total).map(([id]) => id),
          outside: Math.max(0, extra[i].outside),
        }
      }) as [TeamFlags, TeamFlags]
      return { metrics, flags }
    },
  }
}
