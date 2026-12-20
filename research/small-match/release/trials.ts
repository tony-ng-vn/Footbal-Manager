import { simulate } from '../../../src/small-match/engine.ts'
import type { Belief, Intent, MatchEvent, Team, Support } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeBrain, type Release } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { epsilon, possessions, sides } from '../evaluation/events.ts'

export type Opportunity = { view: Belief, plan: Intent }
export type Choice = ReturnType<Release>
export const horizon = 3

// A later attack cannot rescue this particular request. The first pass by
// this player has one second to leave and two further seconds to be received.
export function result(events: MatchEvent[], { view: { tick, self } }: Opportunity) {
  const start = tick / TICK_HZ
  const teams = sides(), track = possessions(teams)
  const stats = teams[self.team]
  let pass: MatchEvent | undefined
  for (const e of events) {
    // Control is recorded at the end of a substep. A contact at the
    // exact same timestamp can be a new impulse after the decision.
    if (e.time < start - epsilon || (e.kind === 'control' && e.time <= start + epsilon)) continue
    if (!pass) {
      if (e.time > start + 1 + epsilon || e.kind === 'restart' || e.kind === 'out' || e.kind === 'goal') break
      if (e.kind === 'control' && e.player !== self.id) return e.team === self.team ? 'other' : 'lost'
      if (e.kind !== 'strike') continue
      if (e.player !== self.id) return e.team === self.team ? 'other' : 'lost'
      if (e.action !== 'pass') return e.action ?? 'other'
      pass = e
    } else if (e.time > pass.time + 2 + epsilon || e.kind !== 'touch' && e.kind !== 'control') break
    track(e, false)
    if (e.kind === 'control') {
      if (stats.direct) return 'direct'
      if (stats.recoveries) return 'recovery'
      if (stats.intercepted) return 'intercepted'
      return 'retained'
    }
  }
  return pass ? 'unresolved' : 'noKick'
}

export function game(seed: number, release: Release, seconds = 60, team?: Team, offBall: Support = support) {
  const candidate = makeBrain(offBall, { release }), standard = makeBrain(offBall)
  return simulate({ seed, seconds, motor,
    brains: [team === 1 ? standard : candidate, team === 0 ? standard : candidate] })
}

export function trials(seed: number, choices: Choice[]) {
  const points: Opportunity[] = []
  const original = game(seed, (view, plan) => {
    if (plan.action === 'pass' && view.tick <= (60 - horizon) * TICK_HZ) points.push({ view, plan })
    return 'go'
  })
  // Only a pure off-ball calculation is reused. Every player's sensor,
  // memory and body run from kickoff. Never reuse a decision after a fork.
  const ids = new Map(original.frames[0].players.map((p, i) => [p.id, i]))
  return points.map(point => {
    const { view: { tick, self } } = point
    const { ball, boots, players } = original.frames[tick]
    const outcomes = choices.map(choice => {
      if (choice === 'go') return result(original.events, point)
      let hit = false
      const fork = game(seed, (view, plan) => {
        if (view.tick !== tick || view.self.id !== self.id) return 'go'
        if (JSON.stringify({ view, plan }) !== JSON.stringify(point)) throw Error('Different observation')
        hit = true
        return choice
      }, tick / TICK_HZ + horizon, undefined,
        b => b.tick < tick ? original.frames[b.tick].intents[ids.get(b.self.id)!] : support(b))
      const at = fork.frames[tick]
      if (!hit || JSON.stringify([ball, boots, players]) !== JSON.stringify([at.ball, at.boots, at.players])) {
        throw Error('Different match before the choice')
      }
      return result(fork.events, point)
    })
    return { seed, ...point, outcomes }
  })
}
