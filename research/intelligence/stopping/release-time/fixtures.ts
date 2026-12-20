import assert from 'node:assert/strict'
import type { Belief, Brain, FrameImpact, Intent, MatchFrame, Motor, Runner, Team } from '../../../../src/small-match/model.ts'
import type { Event } from './timing.ts'

// The full-pitch engine lives in the pinned source archive.
type Key = 'press' | 'line' | 'support' | 'width' | 'direct'
type Plan = Record<Key, number> & { roles: object[] }
type Ability = { number: number }
type Side = { plan: Plan, starter: number, roster: Ability[] }
export type Fixture = {
  seed: number, pitch: object, opening: Team, homeDirection: 1 | -1, offside: boolean, teams: [Side, Side]
}
type Command = { tick: number, team: Team, key: Key, before: number, after: number }
export type Sample = { frame: MatchFrame, events: Event[], frameHits?: FrameImpact[] }
type Original = Sample & { period: number, changes: Command[] }
export type Observe = (view: Belief, plan: Intent) => void
type Native = {
  reference(seed: number): Fixture
  match(fixture: Fixture, opts: { seconds: number, observe: Observe }): Generator<Original>
}
type Period = { offside: boolean }
type Simulation = {
  stream(opts: { period: Period, seconds: number, seed: number, motor: Motor, brains: [Brain, Brain] },
    taps?: { before(state: { tick: number, spent: Set<number> }): void,
      inspect?(step: number, ball: unknown, boots: unknown, players: Runner[]): void }): Generator<Sample>
}

export const file = (name: string) => new URL('../../../../src/' + name + '.ts', import.meta.url).href
export const { reference, match }: Native = await import(file('eleven/match'))
export const { stream }: Simulation = await import(file('small-match/engine'))
const { formation }: { formation(seed: number, ground: object, teams: object[], home: number, opening: Team): Period }
  = await import(file('eleven/formation'))
const { squadBrain }: { squadBrain(team: Team, home: number, ground: object, plan: Plan,
    abilities: ReadonlyMap<number, Ability>, observe: Observe, offside: boolean): Brain }
  = await import(file('eleven/decisions'))

export type Squad = typeof squadBrain

export function fixtures(seed: number) {
  const cases = []
  for (const press of [.64, .86]) for (const team of [0, 1] as const) {
    const fixture = reference(seed)
    assert(fixture.seed === seed && fixture.offside)
    assert.deepEqual(fixture.teams.map(t => t.plan.press), [.64, .86])
    fixture.teams[1].plan.press = press
    if (team) fixture.teams.reverse()
    cases.push({ press, team, fixture })
  }
  return cases
}

export function kickoff({ seed, pitch, teams, homeDirection, opening, offside }: Fixture) {
  const roles = teams.map(t => ({ roles: t.plan.roles, starter: t.starter }))
  const period = formation(seed, pitch, roles, homeDirection, opening)
  period.offside = offside
  return period
}

export function players(config: Fixture, team: Team, observe: Observe, brain = squadBrain) {
  const { roster, plan } = config.teams[team]
  const abilities = new Map(roster.map(p => [p.number, p]))
  return brain(team, config.homeDirection, config.pitch, plan, abilities, observe, config.offside)
}
