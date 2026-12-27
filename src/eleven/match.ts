import { TICK_HZ } from '../types.ts'
import { streamWithRoles, type MatchState, type ReadTurn, type Sample } from '../small-match/engine.ts'
import { periodPursuit } from '../small-match/player.ts'
import { attacks } from '../small-match/rules/boundary.ts'
import { offsideBounds } from '../small-match/rules/offside.ts'
import { arrival, danger, gradedPassSwing, passTime } from '../small-match/perception/reach.ts'
import { approachTime, distance, outfield, resolvePhysical, type Physical, type Direction, type MatchFrame, type Runner, type Team } from '../small-match/model.ts'
import { lineDrop, makeCoach, possession, intensity, type Adjustment, type CoachView, type Plan } from './coaching.ts'
import { formation, regulation, type Ground } from './formation.ts'
import { squadPolicy, type Ability, type Observe, type Tune } from './decisions.ts'

export type Side = {
  name: string, short: string, starter: number, plan: Plan
  roster: (Ability & { number: number, name: string, physical?: Partial<Physical> })[]
}
export type Fixture = {
  seed: number, pitch: Ground, halfSeconds: number, offside: boolean, opening: Team, homeDirection: Direction, teams: [Side, Side]
}
export type Command = Adjustment & { team: Team }
// Both halves share one tick. Playback also needs the pose just before the cut.
export type HalfEnd = Pick<MatchFrame, 'players' | 'boots' | 'ball' | 'score'>
export type MatchSample = Sample & { period: 1 | 2, changes: Command[], halfEnd?: HalfEnd }

// Peripheral offsets the view cosine. Lead scales the projected run time.
function side(seed: number, name: string, short: string, template: Plan, profiles: [number, number][]): Side {
  const plan = structuredClone(template)
  // Rotate the three synthetic shooting profiles across reference fixtures.
  // Custom squads supply the player's own limit directly on the roster.
  const shots = [16, 19, 21]
  const roster = plan.roles.map(({ number, name, duty }, i) => {
    const player = { number, name, peripheral: profiles[i][0], lead: profiles[i][1] }
    if (duty === 'keeper') return player
    const shotSpeed = shots[((seed + number) % shots.length + shots.length) % shots.length]
    return { ...player, physical: { shotSpeed } }
  })
  return { name, short, plan, roster, starter: 9 }
}

export function reference(seed = 20261220): Fixture {
  return { seed, pitch: regulation, offside: true, halfSeconds: 45 * 60, opening: seed & 1 ? 1 : 0, homeDirection: 1, teams: [
    side(seed, 'Manchester City', 'MCI', possession, [
      [-.08,1], [.02,.95], [-.02,1], [-.1,1.04], [.04,.94], [-.12,1.11],
      [.04,1.14], [-.06,1.15], [.07,.92], [-.09,1.13], [.01,1.06],
    ]),
    side(seed, 'Liverpool', 'LIV', intensity, [
      [-.07,1], [-.1,1.15], [-.05,1.12], [.02,.95], [-.06,1.04], [-.11,1.01],
      [.05,1.17], [.03,1.1], [-.07,1.04], [-.04,1.07], [.04,1.14],
    ]),
  ] }
}

// Coaches estimate possession from positions alone.
export function sideline(state: Pick<MatchState, 'tick' | 'players' | 'ball'>, team: Team, sign: Direction,
  pitch: Ground, offside: boolean): CoachView {
  const ball = state.ball.position
  let nearest = 2, pressure = 0
  let carrier: Runner | undefined
  for (const p of state.players) {
    const d = distance(ball, p)
    if (d < nearest) {
      nearest = d
      carrier = p
    } else if (d === nearest && carrier) {
      // An opposing tie is loose. A closer player can still settle it.
      if (carrier.team !== p.team) carrier = undefined
      else if (p.id < carrier.id) carrier = p
    }
    if (p.team !== team && d < 5) pressure++
  }
  let behind = 0
  if (carrier && carrier.team !== team) {
    const players = state.players
    const direction = sign === 1 ? -1 : 1
    const { line, limit } = offsideBounds({ players, player: carrier, direction, ball })
    const depth = line + lineDrop
    if (depth < pitch.length / 2) {
      const defenders = players.filter(p => p.team === team).map(p => ({ ...p, age: 0 }))
      const pressed = defenders.some(p => arrival(p, ball) <= approachTime)
      for (const p of players) {
        if (p.team === team) continue
        const position = direction * p.x
        if (offside && p !== carrier && position > limit) continue
        if (position > line) { behind++; continue }
        if (pressed || p === carrier || direction * p.vx <= 0) continue
        // Test whether the run could beat a normal pass into the space a drop protects.
        const target = { x: direction * depth, y: p.y }
        const length = distance(ball, target)
        const swing = gradedPassSwing(length)
        if (arrival(p, target) <= passTime(length, swing) &&
            danger(defenders, ball, target, 7, swing) < .5) behind++
      }
    }
  }
  const possession = !carrier ? 'loose' : carrier.team === team ? 'us' : 'them'
  return { tick: state.tick, possession, pressure, behind, progress: sign * ball.x / (pitch.length / 2) }
}

export function* match(fixture: Fixture, options: { observe?: Observe, seconds?: number, turn?: ReadTurn,
  tune?: [Tune | undefined, Tune | undefined] } = {}): Generator<MatchSample> {
  const { seed, pitch, teams, halfSeconds } = fixture
  const duration = options.seconds ?? 2 * halfSeconds
  if (!Number.isSafeInteger(halfSeconds * TICK_HZ) || halfSeconds <= 0 ||
    !Number.isFinite(duration) || duration < 0 || duration > 2 * halfSeconds)
    throw new RangeError('Invalid period or match duration.')
  const coaches = teams.map(t => makeCoach(t.plan))
  const abilities = teams.map(t => new Map(t.roster.map(p => [p.number, p])))
  const cut = halfSeconds * TICK_HZ
  let tail: Sample | undefined
  let changes: Command[] = []
  for (const part of [1, 2] as const) {
    const second = part === 2
    const home = attacks(second ? 1 : 0, fixture.homeDirection)
    const opening: Team = second ? (fixture.opening ? 0 : 1) : fixture.opening
    const period = formation(seed, pitch, [
      { roles: teams[0].plan.roles, starter: teams[0].starter },
      { roles: teams[1].plan.roles, starter: teams[1].starter },
    ], home, opening, second ? cut : 0, tail?.frame.score)
    for (const p of period.players) {
      const body = abilities[p.team].get(p.number)?.physical
      if (!p.keeper) p.physical = body ? resolvePhysical({ ...outfield, ...body }) : outfield
      else if (body) p.physical = resolvePhysical(body)
    }
    period.offside = fixture.offside
    period.endTick = part * cut
    const report = options.observe
    const observe: Observe | undefined = !second && report
      ? (view, intent) => { if (view.tick < cut) report(view, intent) } : report
    const pursuit = periodPursuit(pitch)
    const policy = (team: Team) => squadPolicy(team, home, pitch, coaches[team].plan, abilities[team], observe, fixture.offside,
      options.tune?.[team] ?? pursuit)
    for (const sample of streamWithRoles({ seed, period, seconds: duration, policies: [policy(0), policy(1)],
      turn: options.turn,
      coach(state) {
        for (const team of [0, 1] as const) {
          const change = coaches[team].observe(sideline(state, team, attacks(team, home), pitch, fixture.offside))
          if (change) changes.push({ team, ...change })
        }
      }
    })) {
      if (!second && sample.frame.tick === cut) {
        tail = sample
        break
      }
      let halfEnd: HalfEnd | undefined
      if (tail) {
        const { players, boots, ball, score } = tail.frame
        halfEnd = { players, boots, ball, score }
        sample.events.unshift(...tail.events)
        if (tail.frameHits) sample.frameHits = [...tail.frameHits, ...sample.frameHits ?? []]
        tail = undefined
      }
      yield { ...sample, changes, period: part, halfEnd }
      changes = []
    }
    if (!tail) break
  }
}
