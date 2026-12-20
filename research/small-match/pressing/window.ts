import type { MatchEvent, Point, Replay, Team } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { distance, epsilon, possessions, seconds, sides } from '../evaluation/events.ts'
import { ownGoal, pressureRadius } from './choice.ts'

export const horizon = 5
export type Loss = { tick: number, team: Team, position: Point }
const stopped = (e: MatchEvent) => e.kind === 'out' || e.kind === 'goal' || e.kind === 'restart'
export const terminal = (e: MatchEvent, team: Team) => stopped(e) || (e.kind === 'control' && e.team === team)

// The shared audit owns the definition of a live change of settled control.
// Team assignments and scoring are outside the players' decision code.
export function losses(events: MatchEvent[], only?: Team) {
  const teams = sides(), track = possessions(teams)
  const starts: Loss[] = []
  let late = 0, superseded = 0
  for (const [i, e] of events.entries()) {
    const team = e.team === 0 ? 1 : 0
    const previous = teams[team].turnovers
    track(e, false)
    if (previous === teams[team].turnovers || (only !== undefined && only !== team)) continue
    const tick = Math.ceil(e.time * TICK_HZ - epsilon)
    if (tick > (seconds - horizon) * TICK_HZ) { late++; continue }
    let stale = false
    for (let j = i + 1; j < events.length && events[j].time <= tick / TICK_HZ + epsilon; j++) {
      const next = events[j]
      if (terminal(next, team)) stale = true
    }
    if (stale) superseded++
    else starts.push({ tick, team, position: e.position })
  }
  return { starts, late, superseded }
}

// A rival can strike after gaining control but before the first decision.
// Only a pass and its intervening touches can still earn a direct reception.
export function pendingPass(events: MatchEvent[], cut: number, team: Team) {
  let i = cut - 1
  while (i >= 0 && events[i].kind === 'touch') i--
  const e = events[i]
  return e?.kind === 'strike' && e.action === 'pass' && e.team !== team ? events.slice(i, cut) : []
}

export function score(loss: Loss, branch: Pick<Replay, 'frames' | 'events'>, pending: MatchEvent[] = []) {
  const { team, tick, position } = loss
  const attack = team === 0 ? 1 : 0
  const teams = sides(), track = possessions(teams)
  const goal = ownGoal(team)
  const end = tick / TICK_HZ + horizon
  let stop = Infinity
  let recovery = false, shot = false, forward = false, progress = false, conceded = false
  for (const e of pending) track(e, false)
  let strike: MatchEvent | undefined = pending[0], first: MatchEvent | undefined = pending[1]
  for (const e of branch.events) {
    if (e.time > end + epsilon) break
    if (terminal(e, team)) {
      recovery = e.kind === 'control'
      conceded = e.kind === 'goal' && e.team === attack
      stop = e.time
      break
    }
    const before = teams[attack].direct
    track(e, false)
    if (e.kind === 'strike') {
      if (e.team === attack && e.action === 'shoot') shot = true
      strike = e
      first = undefined
    } else if (e.kind === 'touch') first ??= e
    else if (e.kind === 'control') {
      if (distance(position, goal) - distance(e.position, goal) >= 4) progress = true
      if (teams[attack].direct > before && strike && first &&
          (first.position.x - strike.position.x) * (attack ? -1 : 1) >= 2) forward = true
    }
  }
  const pressure = branch.frames.find(f => !f.restart && f.tick / TICK_HZ < stop - epsilon &&
    f.tick / TICK_HZ <= end && f.players.some(p => p.team === team && distance(p, f.ball) <= pressureRadius))
  const pressureTicks = pressure ? pressure.tick - tick : null
  return { recovery, shot, forward, progress, goal: conceded, exposed: shot || forward || progress || conceded,
    pressed: pressureTicks !== null && pressureTicks <= TICK_HZ, pressureTicks }
}
