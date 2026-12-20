// Offline player-only test. Each policy starts from an identical live shot decision.
import { readFileSync, existsSync } from 'node:fs'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { simulate } from '../../../src/small-match/engine.ts'
import { play } from '../../../src/small-match/index.ts'
import { field, type Belief, type Brain, type Intent, type MatchEvent, type Replay, type Team } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { makeSupport, support } from '../../../src/small-match/team.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { checkpoints, type Profiles } from '../../small-match/release/trials.ts'
import { finish, type Actor } from './policy.ts'

type Checkpoint = ReturnType<typeof checkpoints> extends Map<number, infer T> ? T : never
export type Policy = (view: Belief, aim: NonNullable<Intent['aim']>) => Intent
type Point = { tick: number, index: number }
const windowTicks = Math.round(4.8 * TICK_HZ)

function aiming(intent: Intent, team: Team) {
  return intent.aim?.x === (team ? -1 : 1) * field.length / 2
}

function outcome(events: MatchEvent[], id: string, team: Team) {
  let first = false, strike = false, direct = false, goal = false, other = false
  for (const e of events) {
    if (e.kind === 'restart' || e.kind === 'out') break
    if (e.kind === 'goal') {
      goal = e.team === team
      direct = goal && first && !other
      break
    }
    if (e.kind === 'touch' || e.kind === 'strike') {
      if (e.player !== id) other = true
      if (!other) {
        first = true
        if (e.kind === 'strike') strike = true
      }
    }
  }
  return { first, strike, direct, goal }
}

const closed = Symbol('a different player touched the ball or play ended')

function resume(at: Checkpoint, point: Point, policy?: Policy, short = false) {
  const { state, minds, legs, profiles } = structuredClone(at)
  let slot = 0
  let first: Belief | undefined
  let applied = 0, throughTick = -1
  const brain: Brain = () => {
    const index = slot++
    const offBall = profiles ? makeSupport(profiles[state.players[index].team]) : support
    if (index !== point.index) return makeBrain(offBall)(minds[index])
    let view: Belief, held: Intent | undefined, active = true, wasTouching = false
    const ordinary = makeBrain(offBall, { observe: b => { view = b } })(minds[index])
    return sight => {
      const plan = ordinary(sight)
      first ??= view
      if (!active || !policy) return plan
      if (!aiming(plan, view.self.team) || view.restart || !view.ball ||
        (view.tick > point.tick && view.justTouched && !wasTouching)) {
        active = false
        return plan
      }
      wasTouching = view.justTouched
      // Maintain the trained 10 Hz command rate, observing at the game rate.
      if (!held || (view.tick - point.tick) % 2 === 0) {
        held = policy(view, plan.aim!)
        applied++
      }
      throughTick = view.tick
      return held
    }
  }
  const p = state.players[point.index], score = state.score[p.team]
  const replay = simulate({ seed: state.seed, seconds: (point.tick + windowTicks) / TICK_HZ,
    brains: [brain, brain], motor: () => motor(legs) }, {
    from: state,
    before: short ? step => {
      if (step.score[p.team] === score && (step.pending ||
        (step.last && step.last !== state.last && step.last.player !== p.id))) throw closed
    } : undefined,
  })
  if (!first || (policy && !applied)) throw Error('Missing eligible decision')
  return { replay, first, applied, throughTick }
}

export type Moment = { cp: Checkpoint, point: Point, first: Belief,
  aim: NonNullable<Intent['aim']>, game: ReturnType<typeof outcome> }

export function moments(seed: number, onlyFirst = false, match?: { original: Replay, profiles: Profiles }) {
  const original = match?.original ?? play(seed)
  if (original.seed !== seed) throw Error('Recording and checkpoints need the same seed')
  const points: Point[] = []
  let next = 0
  for (const frame of original.frames) {
    if (frame.tick + windowTicks > 60 * TICK_HZ) break
    if (frame.restart || frame.tick < next) continue
    const index = frame.intents.findIndex((intent, i) => aiming(intent, frame.players[i].team))
    if (index < 0) continue
    points.push({ tick: frame.tick, index })
    if (onlyFirst) break
    next = frame.tick + windowTicks
  }
  const snapshots = checkpoints(seed, new Set(points.map(p => p.tick)), match?.profiles)
  return points.map(point => {
    const { tick } = point
    const cp = snapshots.get(tick)!
    if (match && !isDeepStrictEqual(cp.profiles, match.profiles))
      throw Error('This checkpoint did not preserve both support profiles')
    const { first, replay } = resume(cp, point)
    const prefix = original.events.slice(cp.state.eventCount, cp.state.eventCount + replay.events.length)
    if (!isDeepStrictEqual(original.frames.slice(tick, tick + windowTicks + 1), replay.frames) ||
        !isDeepStrictEqual(prefix, replay.events)) throw Error(`Original replay changed at seed ${seed}, tick ${tick}`)
    const aim = replay.frames[0].intents[point.index].aim!
    return { cp, point, first, aim, game: outcome(replay.events, first.self.id, first.self.team) }
  })
}

// A separate starting condition for a paired stress test. The new speed
// vector may change the tactical decision. Never force the original shot.
export function swapApproach({ cp: original, point }: Moment): Moment | undefined {
  const cp = structuredClone(original)
  const p = cp.state.players[point.index]
  if (!p.vy) return undefined
  p.vy = -p.vy
  const { first, replay } = resume(cp, point)
  const plan = replay.frames[0].intents[point.index]
  if (!aiming(plan, p.team)) return undefined
  return { cp, point, first, aim: plan.aim!, game: outcome(replay.events, p.id, p.team) }
}

export function replayShot({ cp, point, first }: Moment, policy: Policy,
  inspect?: (replay: ReturnType<typeof simulate>, throughTick: number) => void) {
  const attempt = resume(cp, point, policy)
  if (!isDeepStrictEqual(first, attempt.first)) throw Error('Different initial belief')
  inspect?.(attempt.replay, attempt.throughTick)
  return outcome(attempt.replay.events, first.self.id, first.self.team)
}

// Training may stop when a direct goal has become impossible. Keep full
// continuations for all reported counts and verify that the labels agree.
export function directGoal({ cp, point, first }: Moment, policy: Policy) {
  try {
    const attempt = resume(cp, point, policy, true)
    return outcome(attempt.replay.events, first.self.id, first.self.team).direct
  } catch (error) {
    if (error === closed) return false
    throw error
  }
}

export function compare(seed: number, policies: Record<string, Policy>) {
  const moment = moments(seed, true)[0]
  if (!moment) return { seed }
  const { first, aim, point: { tick } } = moment
  const { self, ball } = first
  const rows: Record<string, ReturnType<typeof outcome>> = { game: moment.game }
  for (const [k, policy] of Object.entries(policies)) {
    rows[k] = replayShot(moment, policy)
  }
  return { seed, tick, id: self.id, speed: Math.hypot(self.vx, self.vy),
    ballSpeed: ball ? Math.hypot(ball.vx, ball.vy) : null,
    ballGap: ball ? Math.hypot(ball.x-self.x, ball.y-self.y) : null,
    range: ball ? Math.hypot(aim.x-ball.x, aim.y-ball.y) : null, aimY: aim.y,
    facing: Math.acos(Math.max(-1,Math.min(1,Math.cos(self.facing) * (self.team ? -1 : 1)))),
    rows }
}

export function actors() {
  const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
  const best = <T extends { validation: number }>(fits: T[]) =>
    fits.reduce((a, b) => b.validation > a.validation ? b : a)
  type Fit = { validation: number, actor: Actor }
  const original = best<Fit>(read('speed.json').fits).actor
  const forecast = best<{ validation: number, forecast: number[] }>(read('pressure.json').fixed).forecast
  const models: Record<string, Actor> = { inherited: { ...original, forecast } }
  if (existsSync(new URL('movement.json', import.meta.url))) {
    const movement = read('movement.json')
    for (const k of ['solo','pressure']) models[k] = best<Fit>(movement[k]).actor
  }
  return models
}

export function summary(results: ReturnType<typeof compare>[], names: string[]) {
  const entries = results.filter(r => r.rows)
  const counts: Record<string, number[]> = {}
  const paired: Record<string, { deltaPP: number, intervalPP: number[] | null }> = {}
  const n = results.length
  for (const name of ['game', ...names]) {
    const rows = entries.map(r => r.rows![name])
    const wins = rows.filter((r, i) => r.direct && !entries[i].rows!.game.direct).length
    const losses = rows.filter((r, i) => !r.direct && entries[i].rows!.game.direct).length
    counts[name] = [rows.filter(r => r.first).length, rows.filter(r => r.strike).length,
      rows.filter(r => r.direct).length, rows.filter(r => r.goal).length, wins, losses]
    if (name === 'game') continue
    // The first opportunity only. A match with no eligible plan contributes zero.
    const d = wins - losses, delta = 100 * d / n
    const half = 196 * Math.sqrt((wins + losses - d*d/n) / (n * (n - 1)))
    const round = (x: number) => Math.round(100*x) / 100
    paired[name] = { deltaPP: round(delta),
      intervalPP: n > 1 && wins + losses ? [round(Math.max(-100,delta-half)), round(Math.min(100,delta+half))] : null }
  }
  return { matches: n, eligible: entries.length,
    columns: ['first','strike','direct','goal','rescued','lost'], counts, paired }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { first: { type: 'string', default: '1450' },
    count: { type: 'string', default: '24' }, details: { type: 'boolean' } } })
  const start = Number(values.first), count = Number(values.count)
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(count) || count < 1) throw Error('Invalid range')
  const models = actors()
  const policies: Record<string, Policy> = {}
  for (const [key, net] of Object.entries(models)) policies[key] = view => finish(view, net)
  const results = []
  for (let seed = start; seed < start + count; seed++) {
    const row = compare(seed, policies)
    if (values.details) console.log(JSON.stringify(row))
    results.push(row)
  }
  console.log(JSON.stringify(summary(results, Object.keys(policies))))
}
