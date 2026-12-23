import { TICK_HZ } from '../types.ts'
import { stream, type MatchState, type ReadTurn, type Sample } from '../small-match/engine.ts'
import { attacks } from '../small-match/rules/boundary.ts'
import { offsideBounds } from '../small-match/rules/offside.ts'
import { arrival, danger, passSwing, passTime } from '../small-match/perception/reach.ts'
import { motor } from '../small-match/movement.ts'
import { approachTime, type Direction, type MatchFrame, type Runner, type Team } from '../small-match/model.ts'
import { lineDrop, makeCoach, possession, intensity, type Adjustment, type CoachView, type Plan } from './coaching.ts'
import { formation, regulation, type Ground } from './formation.ts'
import { squadBrain, type Ability, type Observe, type Tune } from './decisions.ts'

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
export function sideline(state: Pick<MatchState, 'tick' | 'players' | 'ball'>, team: Team, sign: Direction,
  pitch: Ground, offside: boolean): CoachView {
  const ball = state.ball.position
  let nearest = 2, pressure = 0
  let carrier: Runner | undefined
  for (const p of state.players) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y)
    if (d < nearest) {
      nearest = d
      carrier = p
    }
    if (p.team !== team && d < 5) pressure++
  }
  let behind = 0
  if (carrier && carrier.team !== team) {
    // Assess the next pass only. This is a touchline estimate, never
    // the referee's decision on a pass that has already been played.
    const players = state.players
    const direction = sign === 1 ? -1 : 1
    const { line, limit } = offsideBounds({ players, player: carrier, direction, ball })
    const depth = line + lineDrop
    // A deeper line cannot deny space that is already beyond the pitch.
    if (depth < pitch.length / 2) {
      const defenders = players.filter(p => p.team === team).map(p => ({ ...p, age: 0 }))
      const pressed = defenders.some(p => arrival(p, ball) <= approachTime)
      for (const p of players) {
        if (p.team === team) continue
        const position = direction * p.x
        if (offside && p !== carrier && position > limit) continue
        if (position > line) { behind++; continue }
        if (pressed || p === carrier || direction * p.vx <= 0) continue
        // Could this run beat us to the space a drop would protect?
        // Compare a normal ground pass with the same races players use.
        const target = { x: direction * depth, y: p.y }
        const length = Math.hypot(ball.x - target.x, ball.y - target.y)
        const swing = passSwing(length)
        if (arrival(p, target) <= passTime(length, swing) &&
            danger(defenders, ball, target, 7, swing) < .5) behind++
      }
    }
  }
  const possession = !carrier ? 'loose' : carrier.team === team ? 'us' : 'them'
  return { tick: state.tick, possession, pressure, behind, progress: sign * ball.x / (pitch.length / 2) }
}

// `tune` is an optional research wrapper per team. Without it the match is unchanged.
export type MatchOptions = { observe?: Observe, seconds?: number, turn?: ReadTurn, tune?: [Tune | undefined, Tune | undefined] }
export function* match(fixture: Fixture, options: MatchOptions = {}): Generator<MatchSample> {
  const { seed, pitch, teams, halfSeconds } = fixture
  const duration = options.seconds ?? 2 * halfSeconds
  if (!Number.isSafeInteger(halfSeconds * TICK_HZ) || halfSeconds <= 0 ||
    !Number.isFinite(duration) || duration < 0 || duration > 2 * halfSeconds)
    throw new RangeError('Invalid period or match duration.')
  const coaches = teams.map(t => makeCoach(t.plan))
  // A tune may read its own player's boot, as the players are about to decide.
  let state: MatchState | undefined
  const body = options.tune ? (id: string) => {
    const i = state?.players.findIndex(p => p.id === id) ?? -1
    return i < 0 ? undefined : state!.boots[i]
  } : undefined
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
    period.endTick = part * cut
    const report = options.observe
    const observe: Observe | undefined = !second && report
      ? (view, intent) => { if (view.tick < cut) report(view, intent) } : report
    const brain = (team: Team) => squadBrain(team, home, pitch, coaches[team].plan, abilities[team], observe, fixture.offside,
      options.tune?.[team], body)
    for (const sample of stream({ seed, period, seconds: duration, motor, brains: [brain(0), brain(1)] }, {
      turn: options.turn,
      before(now) {
        state = now
        if (now.tick % TICK_HZ !== 0 || now.pending || now.restart) return
        for (const team of [0, 1] as const) {
          const change = coaches[team].observe(sideline(now, team, attacks(team, home), pitch, fixture.offside))
          if (change) changes.push({ team, ...change })
        }
      }
    })) {
      if (!second && sample.frame.tick === cut) {
        // Preserve the last substep of the half. The break is a cut, never
        // a 50 ms sprint to the opposite goal. Keep a single clock sample.
        const { players, boots, ball, score: result } = sample.frame
        halfEnd = { players, boots, ball, score: result }
        score = result
        tail = sample
        break
      }
      if (tail) {
        sample.events.unshift(...tail.events)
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
