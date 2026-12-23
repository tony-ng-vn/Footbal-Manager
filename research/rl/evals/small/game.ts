// One instrumented 3v3 game for the small-format evals. The teams are built
// exactly as research/rl/core/arena.ts builds them (check.ts proves the same
// score, metrics and flags), plus two things the core cannot express:
//
// - `finisher`: experiment 07's learned forward, a correction to a player's
//   own request while his hand-written plan is a shot at goal. It wraps the
//   whole brain, so it cannot be a TeamSpec hook. Same wrapper as 07's
//   transfer.ts.
// - read-only probes for each policy's skill measure: release choices, the
//   teammates a player has fresh in his belief, where shots are struck from,
//   the line, balls won back. A probe never changes a request.
//
// `legLimit` applies experiment 07's research leg to every player on both
// teams, as its transfer check did. The game has no such limit; default off.
// Research only. Nothing under src/ imports this file.
import { TICK_HZ } from '../../../../src/types.ts'
import { stream, type MatchState } from '../../../../src/small-match/engine.ts'
import { motor } from '../../../../src/small-match/movement.ts'
import { makeBrain } from '../../../../src/small-match/player.ts'
import { makeSupport } from '../../../../src/small-match/team.ts'
import { trackBall } from '../../../../src/small-match/perception/gaze.ts'
import { field, type Belief, type Brain, type Intent, type MatchEvent, type Motor, type Team } from '../../../../src/small-match/model.ts'
import { sideline } from '../../../../src/eleven/match.ts'
import type { CoachView } from '../../../../src/eleven/coaching.ts'
import type { Ground } from '../../../../src/eleven/formation.ts'
import { collector } from '../../core/metrics.ts'
import { possessions, teamStats } from '../../../small-match/evaluation/events.ts'
import { makeRng } from '../../core/rng.ts'
import { build, load, type Loaded, type TeamSpec } from '../../core/spec.ts'
import { legs, type Swing } from '../../experiments/07-finishing-vs-keeper/drill.ts'
import { learned, type Policy } from '../../experiments/07-finishing-vs-keeper/forward.ts'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export type SmallSpec = TeamSpec & { finisher?: { weights: string } } // weights: repo-relative 07 weights file
export type GameJob = { home: SmallSpec, away: SmallSpec, seed: number, seconds: number, legLimit?: boolean }

const FRESH = .6 // seconds: the hand-written passer only considers a teammate seen this recently
const half = field.length / 2

export type TeamRecord = {
  goals: number, shots: number, passes: number, direct: number, completed: number, intercepted: number
  turnovers: number, recoveries: number, possession: number, territory: number, strikes: number, carries: number
  bursts: number, repeats: number, concentrated: number, outside: number
  releaseCalls: number, waits: number, waitRuns: number // release hook: decisions offered, held, runs of holds
  released: number, lostAfterRelease: number // own pass or carry strikes, and those whose next control was the opponent's
  lost: number, wonBack5: number // settled turnovers suffered, and those won back within 5 s with no stoppage
  centroid: number, rearmost: number // mean along-attack position (m, 0 = halfway) over live ticks
  freshTicks: number, mateTicks: number // teammate sightings younger than 0.6 s, of all teammate slots, every player-tick
  decisions: number, freshAtDecision: number // own pass/shot/carry strikes, and fresh teammates in the striker's belief then
  shotRange: number[] // distance from the attacked goal's centre at each shot strike, 0.1 m
  goalTimes: number[], shotTimes: number[] // seconds, for clip windows and per-minute edges
  directTimes: number[], wonBackTimes: number[], burstTimes: number[] // control time of a direct reception, of a ball won back; burst start
  finisherTicks: number
}
export type GameResult = { seed: number, seconds: number, score: [number, number], teams: [TeamRecord, TeamRecord], ms: number }

type Probe = {
  release(belief: Belief, choice: string): void
  record(belief: Belief, intent: Intent): void
}

function brainOf(spec: TeamSpec) {
  const options = { ...(spec.lookAround === undefined ? {} : { lookAround: spec.lookAround }), ...spec.brain }
  return Object.keys(options).length ? options : undefined
}

const policies = new Map<string, Policy>()
function finisherPolicy(path: string): Policy {
  let p = policies.get(path)
  if (!p) policies.set(path, p = { net: JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../..', path), 'utf8')).net })
  return p
}

function team3(loaded: Loaded, team: Team, seed: number, touchline: () => CoachView | undefined, probe: Probe,
  stride: (id: string) => number | undefined, onFinish: () => void): Brain {
  const { profile, attention, peripheral, finisher } = loaded.spec as SmallSpec, brain = brainOf(loaded.spec)
  const sign = team === 0 ? 1 : -1
  let index = 0
  return () => {
    // Exactly as arena.ts brain3, with noise 0 and exploration off.
    const base = { support: makeSupport(profile), options: {
      ...(attention === 'trackBall' ? { attention: trackBall } : {}),
      ...(peripheral === undefined ? {} : { peripheral }), ...brain } }
    let { support, options } = !loaded.factories.length ? base
      : build(loaded, base, { env: '3v3', team, sign, pitch: field, explore: false, touchline }, makeRng(0, seed, team, index++))
    if (options.release) {
      const inner = options.release
      options = { ...options, release: (b, i) => { const c = inner(b, i); probe.release(b, c); return c } }
    }
    if (!finisher) return makeBrain(support, { ...options, record: probe.record })()
    const policy = finisherPolicy(finisher.weights)
    return learned(see => makeBrain(support, { ...options, record: (b, i) => { see(b); probe.record(b, i) } })(), {
      policy, pitch: field, sign, stride,
      active: (belief, intent) => {
        const on = intent.aim?.x === sign * half && !belief.restart && !!belief.ball
        if (on) onFinish()
        return on
      },
    })
  }
}

const blank = (): TeamRecord => ({ goals: 0, shots: 0, passes: 0, direct: 0, completed: 0, intercepted: 0, turnovers: 0,
  recoveries: 0, possession: 0, territory: 0, strikes: 0, carries: 0, bursts: 0, repeats: 0, concentrated: 0, outside: 0,
  releaseCalls: 0, waits: 0, waitRuns: 0, released: 0, lostAfterRelease: 0, lost: 0, wonBack5: 0, centroid: 0, rearmost: 0,
  freshTicks: 0, mateTicks: 0, decisions: 0, freshAtDecision: 0, shotRange: [], goalTimes: [], shotTimes: [], directTimes: [], wonBackTimes: [], burstTimes: [], finisherTicks: 0 })

const loadedCache = new Map<string, Promise<Loaded>>()
const loadSpec = (spec: TeamSpec) => {
  const key = JSON.stringify(spec)
  let p = loadedCache.get(key)
  if (!p) loadedCache.set(key, p = load(spec))
  return p
}

export async function playGame(job: GameJob): Promise<GameResult> {
  const started = performance.now()
  const teams = [await loadSpec(job.home), await loadSpec(job.away)] as [Loaded, Loaded]
  const { seed, seconds } = job
  const out: [TeamRecord, TeamRecord] = [blank(), blank()]
  const teamOf = new Map<string, Team>()
  // Per player: last tick a release was held (for runs) and fresh teammates at the latest decision.
  const lastHold = new Map<string, number>(), freshNow = new Map<string, number>()
  const probe = (team: Team): Probe => ({
    release(b, choice) {
      const t = out[team]
      t.releaseCalls++
      if (choice !== 'go') {
        t.waits++
        if ((lastHold.get(b.self.id) ?? -9) < b.tick - 1) t.waitRuns++
        lastHold.set(b.self.id, b.tick)
      }
    },
    record(b) {
      let fresh = 0
      for (const p of b.others) if (p.team === b.self.team && p.id !== b.self.id && p.age < FRESH) fresh++
      freshNow.set(b.self.id, fresh)
      out[team].freshTicks += fresh
      out[team].mateTicks += 2
    },
  })
  const swings = new Map<string, Swing>()
  const anyFinisher = teams.some(t => (t.spec as SmallSpec).finisher)
  const move: Motor = job.legLimit || anyFinisher ? legs(!!job.legLimit, [], swings) : motor
  const stride = (id: string) => swings.get(id)?.phase
  const views: [CoachView | undefined, CoachView | undefined] = [undefined, undefined]
  const watch = teams.some(t => t.factories.length) ? {
    before(state: MatchState) {
      if (state.tick % TICK_HZ !== 0 || state.pending || state.restart) return
      for (const team of [0, 1] as const) views[team] = sideline(state, team, team === 0 ? 1 : -1, field as Ground, false)
    },
  } : undefined
  const brains = ([0, 1] as const).map(team => team3(teams[team], team, seed, () => views[team], probe(team), stride,
    () => { out[team].finisherTicks++ })) as [Brain, Brain]
  const metrics = collector(field)
  let score: [number, number] = [0, 0], live = 0
  // Event-derived skills.
  let settled: Team | undefined
  const open: ({ team: Team, until: number } | undefined)[] = [undefined, undefined] // won-back windows
  let releaseFrom: Team | undefined // a pass or carry strike awaiting the next control
  const sideSign = (team: Team) => team === 0 ? 1 : -1
  const closeWindows = () => { open[0] = open[1] = undefined }
  // The shared possession tracker and burst rule, mirrored to time-stamp what the collector only counts.
  const mirror = [teamStats(), teamStats()], track = possessions(mirror), recent: { time: number, team: Team }[] = []
  let waiting = false
  const stamp = (x: number) => Math.round(100 * x) / 100
  const onEvent = (e: MatchEvent) => {
    const t = out[e.team]
    const before = [mirror[0].direct, mirror[1].direct]
    track(e, waiting)
    for (const k of [0, 1] as const) if (mirror[k].direct > before[k]) out[k].directTimes.push(stamp(e.time))
    if (e.kind === 'restart') { waiting = true; recent.length = 0 }
    else if (e.kind === 'strike' || e.kind === 'touch') {
      waiting = false
      while (recent.length && e.time - recent[0].time > .1 + 1e-8) recent.shift()
      recent.push({ time: e.time, team: e.team })
      if (recent.length === 4) for (const k of new Set(recent.map(r => r.team))) out[k].burstTimes.push(stamp(recent[0].time))
    }
    if (e.kind === 'strike') {
      if (e.action === 'shoot') {
        const goalX = sideSign(e.team) * half
        t.shotRange.push(Math.round(10 * Math.hypot(e.position.x - goalX, e.position.y)) / 10)
        t.shotTimes.push(stamp(e.time))
      }
      if (e.action === 'pass' || e.action === 'carry') { t.released++; releaseFrom = e.team }
      if (e.action === 'pass' || e.action === 'shoot' || e.action === 'carry') {
        t.decisions++
        t.freshAtDecision += freshNow.get(e.player!) ?? 0
      }
      return
    }
    if (e.kind === 'touch') return
    if (e.kind === 'control') {
      if (releaseFrom !== undefined) {
        if (e.team !== releaseFrom) out[releaseFrom].lostAfterRelease++
        releaseFrom = undefined
      }
      const w = open[e.team]
      if (w && e.time <= w.until + 1e-9) { t.wonBack5++; t.wonBackTimes.push(stamp(e.time)); open[e.team] = undefined }
      if (settled !== undefined && settled !== e.team) {
        out[settled].lost++
        open[settled] = { team: settled, until: e.time + 5 }
      }
      settled = e.team
      return
    }
    // Any stoppage ends possession, the open windows and a pending release.
    settled = undefined
    releaseFrom = undefined
    closeWindows()
    if (e.kind === 'goal') t.goalTimes.push(stamp(e.time))
  }
  for (const s of stream({ seed, seconds, brains, motor: move }, watch)) {
    metrics.frame(s.frame)
    metrics.events(s.events)
    score = s.frame.score
    for (const e of s.events) onEvent(e)
    if (!s.frame.restart) {
      live++
      for (const team of [0, 1] as const) {
        let sum = 0, n = 0, rear = Infinity
        for (const p of s.frame.players) {
          if (!teamOf.size) break
          if (teamOf.get(p.id) !== team) continue
          const x = sideSign(team) * p.x
          sum += x; n++
          if (x < rear) rear = x
        }
        if (n) { out[team].centroid += sum / n; out[team].rearmost += rear }
      }
    }
    if (!teamOf.size) for (const p of s.frame.players) teamOf.set(p.id, p.team)
  }
  const { metrics: m, flags } = metrics.result()
  for (const team of [0, 1] as const) {
    const t = out[team], x = m[team], f = flags[team]
    Object.assign(t, { goals: x.goals, shots: x.shots, passes: x.passes, direct: x.direct, completed: x.completed,
      intercepted: x.intercepted, turnovers: x.turnovers, recoveries: x.recoveries, possession: x.possession,
      territory: x.territory, strikes: x.strikes, carries: x.carries, bursts: f.contactBursts, repeats: f.repeatStrikes,
      concentrated: f.concentrated.length ? 1 : 0, outside: Math.round(100 * f.outside) / 100 })
    t.centroid = live ? Math.round(1000 * t.centroid / live) / 1000 : 0
    t.rearmost = live ? Math.round(1000 * t.rearmost / live) / 1000 : 0
  }
  return { seed, seconds, score, teams: out, ms: Math.round(performance.now() - started) }
}
