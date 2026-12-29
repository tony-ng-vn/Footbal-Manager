// Play one match between two TeamSpecs on the game's own engine. Nothing
// here changes physics, rules or what a player can see. Metrics are
// collected as the match streams, so frames are kept only on request.
import { TICK_HZ } from '../../../src/types.ts'
import { stream, type MatchState } from '../../../src/small-match/engine.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { makeSupport } from '../../../src/small-match/team.ts'
import { trackBall } from '../../../src/small-match/perception/gaze.ts'
import { field, type Belief, type Brain, type FrameImpact, type MatchEvent, type MatchFrame, type Pitch, type Team } from '../../../src/small-match/model.ts'
import { match, sideline, type Fixture, type HalfEnd, type Side } from '../../../src/eleven/match.ts'
import type { CoachView } from '../../../src/eleven/coaching.ts'
import { regulation, type Ground } from '../../../src/eleven/formation.ts'
import type { Tune } from '../../../src/eleven/decisions.ts'
import { audit } from '../../small-match/evaluation/index.ts'
import { collector, type TeamFlags, type TeamMetrics } from './metrics.ts'
import { plans } from './plans.ts'
import { makeRng } from './rng.ts'
import { build, load, type Env, type Loaded, type Step, type TeamSpec } from './spec.ts'

export type PlayOptions = {
  seconds?: number // 3v3 default 60. 11v11 default both halves
  halfSeconds?: number // 11v11 only, default 2700. Ends change at this time
  collect?: [boolean, boolean] // teams whose modules record steps (and explore unless told otherwise)
  explore?: boolean // default true for collecting teams, false otherwise
  noise?: number // exploration seed, independent of the match seed
  frames?: boolean | [number, number] // keep all frames or a [from, to] window in seconds
  events?: boolean
  audit?: boolean // 3v3 at 60 s only: also run the shared replay audit
  intentTagSide?: Team // 3v3 only: track changes in leading [tag] labels on this team's intents
  gaze?: boolean // with frames: add each player's line of sight to every kept frame as `gaze`, in player order
}

// Local observers see each sample after scoring. Keep callbacks off the job wire.
type LocalOptions = PlayOptions & {
  onSample?: (frame: MatchFrame, events: readonly MatchEvent[], hits: readonly FrameImpact[]) => void
}

type RecordedFrame = MatchFrame & { halfEnd?: HalfEnd }

export type Played = {
  env: Env, seed: number, seconds: number, labels: [string, string], pitch: Pitch
  score: [number, number], metrics: [TeamMetrics, TeamMetrics], flags: [TeamFlags, TeamFlags]
  intentTags?: [number, string][] // tick and tag when the tagged players agree on a new label
  coach?: [number, number] // 11v11: tactical adjustments made by each coach
  steps?: Step[], frames?: RecordedFrame[], events?: MatchEvent[], frameHits?: FrameImpact[]
  audit?: { errors: Record<string, number>, warnings: Record<string, number> }
  ms: number // process CPU milliseconds spent simulating this request, zero for reuse
}

type Prepared = { teams: [Loaded, Loaded], steps?: Step[], sink: (team: Team) => ((s: Step) => void) | undefined,
  explore: (team: Team) => boolean, noise: number, sight?: Map<string, number> }
// The line of sight a player's sensor used at the frame's tick: the achieved
// gaze, or the torso when gaze is not independent. Presentation only.
export type SightFrame = MatchFrame & { gaze?: number[] }
const watch = (sight: Map<string, number>) => (belief: Belief) => { sight.set(belief.self.id, belief.gaze ?? belief.self.facing) }
const stamp = (frame: MatchFrame, sight: Map<string, number>) => {
  (frame as SightFrame).gaze = frame.players.map(p => sight.get(p.id) ?? p.facing)
}

function prepare(teams: [Loaded, Loaded], options: PlayOptions): Prepared {
  const collect = options.collect ?? [false, false]
  const steps: Step[] | undefined = collect[0] || collect[1] ? [] : undefined
  return {
    teams, steps, noise: options.noise ?? 0, sight: options.gaze && options.frames ? new Map() : undefined,
    sink: team => collect[team] ? s => steps!.push(s) : undefined,
    explore: team => options.explore ?? collect[team],
  }
}

function window(options: PlayOptions, seconds: number): [number, number] | undefined {
  const { frames } = options
  if (options.audit) return [0, seconds * TICK_HZ]
  if (!frames) return
  const [from, to] = frames === true ? [0, seconds] : frames
  if (!(from >= 0 && to >= from)) throw new RangeError('Expected a frame window [from, to] in seconds')
  return [Math.round(from * TICK_HZ), Math.round(to * TICK_HZ)]
}

// The hand-written brain settings a TeamSpec switches on: `brain`, and the older top-level `lookAround`.
function brainOf(spec: TeamSpec) {
  const options = { ...(spec.lookAround === undefined ? {} : { lookAround: spec.lookAround }), ...spec.brain }
  return Object.keys(options).length ? options : undefined
}

function brain3(p: Prepared, team: Team, seed: number, touchline: () => CoachView | undefined): Brain {
  const loaded = p.teams[team], { profile, attention, peripheral } = loaded.spec, brain = brainOf(loaded.spec)
  let index = 0
  return () => {
    const base = { support: makeSupport(profile), options: {
      ...(attention === 'trackBall' ? { attention: trackBall } : {}),
      ...(peripheral === undefined ? {} : { peripheral }), ...(p.sight ? { record: watch(p.sight) } : {}), ...brain } }
    if (!loaded.factories.length) return makeBrain(base.support, base.options)()
    const { support, options } = build(loaded, base,
      { env: '3v3', team, sign: team === 0 ? 1 : -1, pitch: field, explore: p.explore(team), touchline },
      makeRng(p.noise, seed, team, index++), p.sink(team))
    return makeBrain(support, options)()
  }
}

// Arena runs are synchronous and each worker plays one match at a time.
// Wall clocks also charge descheduling and can include laptop sleep.
function cpuMilliseconds(start: NodeJS.CpuUsage) {
  const { user, system } = process.cpuUsage(start)
  return (user + system) / 1000
}

function recordTag(changes: [number, string][], frame: MatchFrame, side: Team) {
  let tag: string | undefined
  for (const [i, intent] of frame.intents.entries()) {
    if (frame.players[i].team !== side || !intent.reason.startsWith('[')) continue
    const end = intent.reason.indexOf(']')
    if (end < 0) throw new Error('Unclosed intent tag')
    const next = intent.reason.slice(1, end)
    if (tag !== undefined && tag !== next) return // a transition is still in progress
    tag = next
  }
  if (tag !== undefined && tag !== changes.at(-1)?.[1]) changes.push([frame.tick, tag])
}

export function run3(teams: [Loaded, Loaded], seed: number, options: LocalOptions = {},
  decisionFrames?: MatchFrame[]): Played {
  const seconds = options.seconds ?? 60
  if (options.audit && seconds !== 60) throw new RangeError('The shared replay audit expects 60 seconds')
  const started = process.cpuUsage()
  const p = prepare(teams, options), keep = window(options, seconds), metrics = collector(field)
  const frames: MatchFrame[] = [], events: MatchEvent[] = []
  let frameHits: FrameImpact[] | undefined, score: [number, number] = [0, 0]
  // A team with modules may read a sideline sample, taken as the 11v11 match
  // takes it for its coach: once a second in open play, before the players
  // decide. It observes only. Plain teams skip it, and it reads the pitch length alone.
  const views: [CoachView | undefined, CoachView | undefined] = [undefined, undefined]
  const watch = teams.some(t => t.factories.length) ? {
    before(state: MatchState) {
      if (state.tick % TICK_HZ !== 0 || state.pending || state.restart) return
      for (const team of [0, 1] as const) views[team] = sideline(state, team, team === 0 ? 1 : -1, field as Ground, false)
    },
  } : undefined
  const tags: [number, string][] | undefined = options.intentTagSide === undefined ? undefined : []
  let previous: MatchFrame | undefined
  for (const s of stream({ seed, seconds, brains: [brain3(p, 0, seed, () => views[0]), brain3(p, 1, seed, () => views[1])], motor }, watch)) {
    // A 3v3 decision is recorded before stream yields its tick. Critics
    // need that frame and its predecessor for velocity, plus tick zero.
    if (decisionFrames) {
      const tick = s.frame.tick
      if (!tick || p.steps?.at(-1)?.tick === tick) {
        if (previous) decisionFrames[previous.tick] = previous
        decisionFrames[tick] = s.frame
      }
      previous = s.frame
    }
    if (tags) recordTag(tags, s.frame, options.intentTagSide!)
    metrics.frame(s.frame)
    metrics.events(s.events)
    score = s.frame.score
    options.onSample?.(s.frame, s.events, s.frameHits ?? [])
    if (keep && s.frame.tick >= keep[0] && s.frame.tick <= keep[1]) {
      if (p.sight) stamp(s.frame, p.sight)
      frames.push(s.frame)
    }
    if (options.events || options.audit || keep) events.push(...s.events)
    if (s.frameHits && keep) (frameHits ??= []).push(...s.frameHits)
  }
  const out: Played = { env: '3v3', seed, seconds, labels: [teams[0].spec.label, teams[1].spec.label], pitch: field,
    score, ...metrics.result(), ms: 0 }
  if (tags) out.intentTags = tags
  if (options.audit) {
    const report = audit({ seed, frames, events, frameHits })
    const count = (list: { code: string, count: number }[]) => Object.fromEntries(list.map(f => [f.code, f.count]))
    out.audit = { errors: count(report.errors), warnings: count(report.warnings) }
  }
  finish(out, p, options, frames, events, frameHits)
  out.ms = cpuMilliseconds(started)
  return out
}

function finish(out: Played, p: Prepared, options: PlayOptions, frames: MatchFrame[], events: MatchEvent[], frameHits?: FrameImpact[]) {
  if (p.steps) out.steps = p.steps
  if (options.frames) {
    out.frames = frames
    if (frameHits) out.frameHits = frameHits
  }
  if (options.events || options.frames) out.events = events
}

export function side(spec: TeamSpec): Side {
  const template = plans[spec.plan ?? 'possession']
  if (!template) throw new RangeError('Unknown plan ' + spec.plan)
  const plan = structuredClone(template.plan)
  for (const [key, value] of Object.entries(spec.planValues ?? {})) {
    if (!['width', 'line', 'press', 'direct', 'support'].includes(key) || !Number.isFinite(value))
      throw new RangeError('Invalid plan value ' + key)
    plan[key as 'width'] = value
  }
  for (const [number, change] of Object.entries(spec.roles ?? {})) {
    const role = plan.roles.find(r => r.number === Number(number))
    if (!role) throw new RangeError('No role with shirt number ' + number)
    Object.assign(role, structuredClone(change))
  }
  const abilities = spec.abilities ?? template.abilities
  if (abilities.length !== plan.roles.length) throw new RangeError('Expected one ability pair per role')
  const roster = plan.roles.map(({ number, name }, i) => ({ number, name, peripheral: abilities[i][0], lead: abilities[i][1] }))
  return { name: spec.label, short: spec.label.slice(0, 3).toUpperCase(), starter: 9, plan, roster }
}

export function fixture(home: TeamSpec, away: TeamSpec, seed: number, halfSeconds = 45 * 60): Fixture {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Expected an unsigned 32-bit seed')
  return { seed, pitch: regulation, offside: true, halfSeconds, opening: seed & 1 ? 1 : 0, homeDirection: 1,
    teams: [side(home), side(away)] }
}

export function run11(teams: [Loaded, Loaded], seed: number, options: LocalOptions = {}): Played {
  const started = process.cpuUsage()
  const game = fixture(teams[0].spec, teams[1].spec, seed, options.halfSeconds)
  const seconds = options.seconds ?? 2 * game.halfSeconds
  if (options.audit) throw new RangeError('The shared replay audit covers 3v3 only. Read `flags` for 11v11')
  const p = prepare(teams, options), keep = window(options, seconds), metrics = collector(regulation)
  const tune = ([0, 1] as const).map((team): Tune | undefined => {
    const loaded = teams[team], brain = brainOf(loaded.spec)
    if (!loaded.factories.length && !brain) return
    return (support, brainOptions, { role, sign, plan }) => build(loaded, { support, options: { ...brainOptions, ...brain } },
      { env: '11v11', team, sign, pitch: regulation, explore: p.explore(team), role, plan },
      makeRng(p.noise, seed, team, role.number, sign), p.sink(team))
  }) as [Tune | undefined, Tune | undefined]
  const frames: RecordedFrame[] = [], events: MatchEvent[] = [], coach: [number, number] = [0, 0]
  let frameHits: FrameImpact[] | undefined, score: [number, number] = [0, 0]
  for (const s of match(game, { seconds, tune: tune[0] || tune[1] ? tune : undefined, observe: p.sight && watch(p.sight) })) {
    // The home side attacks +x in the first half and changes ends once.
    metrics.frame(s.frame, s.period === 1 ? game.homeDirection : game.homeDirection === 1 ? -1 : 1)
    metrics.events(s.events)
    score = s.frame.score
    options.onSample?.(s.frame, s.events, s.frameHits ?? [])
    for (const c of s.changes) coach[c.team]++
    if (keep && s.frame.tick >= keep[0] && s.frame.tick <= keep[1]) {
      if (p.sight) stamp(s.frame, p.sight)
      frames.push(s.halfEnd ? { ...s.frame, halfEnd: s.halfEnd } : s.frame)
    }
    if (options.events || keep) events.push(...s.events)
    if (s.frameHits && keep) (frameHits ??= []).push(...s.frameHits)
  }
  const out: Played = { env: '11v11', seed, seconds, labels: [teams[0].spec.label, teams[1].spec.label],
    pitch: regulation, score, ...metrics.result(), coach, ms: 0 }
  finish(out, p, options, frames, events, frameHits)
  out.ms = cpuMilliseconds(started)
  return out
}

export const run = (env: Env, teams: [Loaded, Loaded], seed: number, options?: LocalOptions) =>
  env === '3v3' ? run3(teams, seed, options) : run11(teams, seed, options)

export async function play3(home: TeamSpec, away: TeamSpec, seed: number, options?: LocalOptions) {
  return run3([await load(home), await load(away)], seed, options)
}
export async function play11(home: TeamSpec, away: TeamSpec, seed: number, options?: LocalOptions) {
  return run11([await load(home), await load(away)], seed, options)
}
export async function play(env: Env, home: TeamSpec, away: TeamSpec, seed: number, options?: LocalOptions) {
  return env === '3v3' ? play3(home, away, seed, options) : play11(home, away, seed, options)
}
