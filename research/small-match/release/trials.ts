import { simulate, type MatchState } from '../../../src/small-match/engine.ts'
import type { Belief, Brain, Intent, MatchEvent, Support, Team } from '../../../src/small-match/model.ts'
import { motor, type Legs } from '../../../src/small-match/movement.ts'
import { makeBrain, playerMemory, type Release } from '../../../src/small-match/player.ts'
import { makeSupport, support, type SupportProfile } from '../../../src/small-match/team.ts'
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

export type Profiles = readonly [SupportProfile, SupportProfile]

// The observer sees the other side's movements, never its support settings.
function teams(profiles: Profiles | undefined, create: (offBall: Support, team: Team) => Brain): [Brain, Brain] {
  const side = (team: Team) => create(profiles ? makeSupport(profiles[team]) : support, team)
  return [side(0), side(1)]
}

export function game(seed: number, release: Release, seconds = 60, team?: Team, profiles?: Profiles) {
  const brains = teams(profiles, (offBall, side) =>
    makeBrain(offBall, { release: team === undefined || team === side ? release : undefined }))
  return simulate({ seed, seconds, motor, brains })
}

type Branch = {
  state: MatchState
  minds: ReturnType<typeof playerMemory>[]
  legs: Legs
  profiles?: Profiles
}

// Capture pre-decision state only for the requested ticks. One extra replay
// per match avoids copying each player's memory at every observation tick.
export function checkpoints(seed: number, ticks: Set<number>, profiles?: Profiles) {
  const checkpoints = new Map<number, Branch>()
  const minds: Branch['minds'] = [], legs: Branch['legs'] = new Map()
  const brains = teams(profiles, offBall => {
    const make = makeBrain(offBall)
    return () => {
      const memory = playerMemory()
      minds.push(memory)
      return make(memory)
    }
  })
  if (ticks.size) simulate({ seed, seconds: Math.max(...ticks) / TICK_HZ, brains, motor: () => motor(legs) }, {
    before(state) {
      if (ticks.has(state.tick)) checkpoints.set(state.tick, structuredClone({ state, minds, legs, profiles }))
    },
  })
  return checkpoints
}

export function continueMatch(at: Branch, release: Release, observe?: (belief: Belief) => void) {
  const { state, minds, legs, profiles } = structuredClone(at)
  let i = 0
  const brains = teams(profiles, offBall => {
    const make = makeBrain(offBall, { release, observe })
    return () => make(minds[i++])
  })
  return simulate({ seed: state.seed, seconds: state.tick / TICK_HZ + horizon,
    brains, motor: () => motor(legs) }, { from: state })
}

export function trials(seed: number, choices: Choice[], match?: { profiles: Profiles, team: Team }) {
  const points: Opportunity[] = []
  const original = game(seed, (view, plan) => {
    if (plan.action === 'pass' && view.tick <= (60 - horizon) * TICK_HZ) points.push({ view, plan })
    return 'go'
  }, 60, match?.team, match?.profiles)
  const states = checkpoints(seed, new Set(points.map(p => p.view.tick)), match?.profiles)
  return points.map(point => {
    const { view: { tick, self } } = point
    const { ball, boots, players } = original.frames[tick]
    const outcomes = choices.map(choice => {
      if (choice === 'go') return result(original.events, point)
      let hit = false
      const checkpoint = states.get(tick)!
      const fork = continueMatch(checkpoint, (view, plan) => {
        if (view.tick !== tick || view.self.id !== self.id) return 'go'
        if (JSON.stringify({ view, plan }) !== JSON.stringify(point)) throw Error('Different observation')
        hit = true
        return choice
      })
      const at = fork.frames[0]
      if (!hit || JSON.stringify([ball, boots, players]) !== JSON.stringify([at.ball, at.boots, at.players])) {
        throw Error('Different match before the choice')
      }
      // A previous substep may end at precisely the instant of this choice.
      return result([...original.events.slice(0, checkpoint.state.eventCount), ...fork.events], point)
    })
    return { seed, ...point, outcomes }
  })
}
