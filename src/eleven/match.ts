import { TICK_HZ } from '../types.ts'
import { stream, type MatchState, type Sample } from '../small-match/engine.ts'
import { attacks } from '../small-match/rules/boundary.ts'
import { motor } from '../small-match/movement.ts'
import type { Direction, MatchFrame, Team } from '../small-match/model.ts'
import { makeCoach, possession, intensity, type Adjustment, type CoachView, type Plan } from './coaching.ts'
import { formation, regulation, type Ground } from './formation.ts'
import { squadBrain, type Ability, type Observe } from './decisions.ts'

export type Side = {
  name: string, short: string, starter: number, plan: Plan
  roster: (Ability & { number: number, name: string })[]
}
export type Fixture = {
  seed: number, pitch: Ground, halfSeconds: number, offside: boolean, opening: Team, homeDirection: Direction, teams: [Side, Side]
}
export type Command = Adjustment & { team: Team }
// At the change of ends there are two poses at one instant, but only one
// active decision. Keep the old physical endpoint for sub-tick playback.
export type HalfEnd = Pick<MatchFrame, 'players' | 'boots' | 'ball' | 'score'>
export type MatchSample = Sample & { period: 1 | 2, changes: Command[], halfEnd?: HalfEnd }

// Fictional players. Peripheral is a cosine offset in the view cone, lead a
// multiplier of the observed run extrapolation. Both affect options, not luck.
function side(name: string, short: string, template: Plan, profiles: [number, number][]): Side {
  const plan = structuredClone(template)
  const roster = plan.roles.map(({ number, name }, i) =>
    ({ number, name, peripheral: profiles[i][0], lead: profiles[i][1] }))
  return { name, short, plan, roster, starter: 9 }
}

export function reference(seed = 20261220): Fixture {
  return { seed, pitch: regulation, offside: true, halfSeconds: 45 * 60, opening: seed & 1 ? 1 : 0, homeDirection: 1, teams: [
    side('Manchester City', 'MCI', possession, [
      [-.08,1], [.02,.95], [-.02,1], [-.1,1.04], [.04,.94], [-.12,1.11],
      [.04,1.14], [-.06,1.15], [.07,.92], [-.09,1.13], [.01,1.06],
    ]),
    side('Liverpool', 'LIV', intensity, [
      [-.07,1], [-.1,1.15], [-.05,1.12], [.02,.95], [-.06,1.04], [-.11,1.01],
      [.05,1.17], [.03,1.1], [-.07,1.04], [-.04,1.07], [.04,1.14],
    ]),
  ] }
}

// A sideline sample contains counts and territory, never an intention or
// another observer's memory. Estimate possession from proximity to the ball.
function sideline(state: MatchState, team: Team, sign: Direction, pitch: Ground): CoachView {
  const ball = state.ball.position
  let nearest = 2, possession: CoachView['possession'] = 'loose', pressure = 0
  const defenders: number[] = []
  for (const p of state.players) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y)
    if (d < nearest) {
      nearest = d
      possession = p.team === team ? 'us' : 'them'
    }
    if (p.team === team) defenders.push(sign * p.x)
    else if (d < 5) pressure++
  }
  const line = Math.min(0, defenders.sort((a, b) => a - b)[1])
  const behind = state.players.filter(p => p.team !== team && sign * p.x < line).length
  return { tick: state.tick, possession, pressure, behind, progress: sign * ball.x / (pitch.length / 2) }
}

export function* match(fixture: Fixture, options: { observe?: Observe, seconds?: number } = {}): Generator<MatchSample> {
  const { seed, pitch, teams, halfSeconds } = fixture
  const duration = options.seconds ?? 2 * halfSeconds
  if (!Number.isSafeInteger(halfSeconds * TICK_HZ) || halfSeconds <= 0 ||
    !Number.isFinite(duration) || duration < 0 || duration > 2 * halfSeconds)
    throw new RangeError('Invalid period or match duration.')
  const coaches = teams.map(t => makeCoach(t.plan))
  const abilities = teams.map(t => new Map(t.roster.map(p => [p.number, p])))
  let score: [number, number] = [0, 0]
  const cut = halfSeconds * TICK_HZ, stop = Math.round(duration * TICK_HZ)
  let tail: Sample | undefined, halfEnd: HalfEnd | undefined
  let changes: Command[] = []
  for (const part of [1, 2] as const) {
    const second = part === 2
    const home = attacks(second ? 1 : 0, fixture.homeDirection)
    const opening: Team = second ? (fixture.opening ? 0 : 1) : fixture.opening
    const start = second ? halfSeconds * TICK_HZ : 0
    const period = formation(seed, pitch, [
      { roles: teams[0].plan.roles, starter: teams[0].starter },
      { roles: teams[1].plan.roles, starter: teams[1].starter },
    ], home, opening, start, score)
    period.offside = fixture.offside
    const report = options.observe
    const observe: Observe | undefined = !second && report
      ? (view, intent) => { if (view.tick < cut) report(view, intent) } : report
    const brain = (team: Team) => squadBrain(team, home, pitch, coaches[team].plan, abilities[team], observe, fixture.offside)
    const seconds = Math.min(duration, part * halfSeconds)
    for (const sample of stream({ seed, period, seconds, motor, brains: [brain(0), brain(1)] }, {
      before(state) {
        // Capture before a pending placement. A whistle in the final
        // interval still counts, but play resumes with the next kickoff.
        if (!second && state.tick === cut) halfEnd = {
          players: state.players.map(p => ({ ...p, speed: Math.hypot(p.vx, p.vy) })),
          boots: state.boots.map(b => ({ ...b })), ball: { ...state.ball.position }, score: [...state.score]
        }
        if (state.tick % TICK_HZ !== 0 || state.pending || state.restart) return
        for (const team of [0, 1] as const) {
          const change = coaches[team].observe(sideline(state, team, attacks(team, home), pitch))
          if (change) changes.push({ team, ...change })
        }
      }
    })) {
      if (!second && sample.frame.tick === cut) {
        // Preserve the last substep of the half. The break is a cut, never
        // a 50 ms sprint to the opposite goal. Keep a single clock sample.
        score = sample.frame.score
        tail = sample
        break
      }
      if (tail) {
        sample.events.unshift(...tail.events.filter(e => e.kind !== 'restart'))
        if (tail.frameHits) sample.frameHits = [...tail.frameHits, ...sample.frameHits ?? []]
        tail = undefined
      }
      yield { ...sample, changes, period: part, halfEnd }
      halfEnd = undefined
      changes = []
    }
    if (stop < cut) break
  }
}
