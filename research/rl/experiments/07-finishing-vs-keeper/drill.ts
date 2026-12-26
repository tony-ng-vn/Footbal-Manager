// One finishing chance on the current match engine: a moving ball 8 to 20 m
// from a full-size goal, one forward, the 11v11 goalkeeper and sometimes a
// chasing defender. The engine's own loop, sensor, motor, ankle, contact
// solver and referee run unchanged. This file only builds the starting state,
// optionally limits the swing a leg can supply, and reads the events.
// Research only. Nothing under src/ imports this file.
import { createInterface } from 'node:readline'
import { DT, RADIUS, type Ball } from '../../../../src/physics/types.ts'
import { OFFSET } from '../../../../src/possession.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { atan2, cos, sin } from '../../../../src/small-match/angles.ts'
import { stream, substeps, type MatchState } from '../../../../src/small-match/engine.ts'
import { motor } from '../../../../src/small-match/movement.ts'
import type { Belief, Boot, Brain, FrameImpact, Intent, MatchEvent, MatchFrame, Motor, Period, Runner } from '../../../../src/small-match/model.ts'
import { possession } from '../../../../src/eleven/coaching.ts'
import { squadBrain, type Ability, type BrainOptions, type Tune } from '../../../../src/eleven/decisions.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import { finishAt, type Actor } from '../../../intelligence/finishing-004/policy.ts'
import { collector } from '../../core/metrics.ts'
import { save } from '../../core/record.ts'
import { makeRng } from '../../core/rng.ts'
import { summarize, verdict } from '../../core/stats.ts'
import { ACT, BODY, OBS, learned, mirrorAct, mirrorObs, period as decisionTicks, type Policy, type Step } from './forward.ts'

// The trial leg from research/contact/feasibility.md: the boot travels from
// 0.11 to 0.59 m ahead of the runner, drives at up to 110 m/s^2 and brakes at
// up to 130 m/s^2, and must be able to stop on a miss.
export const leg = { back: .11, end: .59, drive: 110, brake: 130, speed: 8.9 }
const ramp = (u: number, a: number) => {
  const n = Math.max(0, Math.ceil(u / (a * DT)) - 1)
  return DT * n * (u - a * DT * (n + 1) / 2)
}
function fastestWhere(fits: (u: number) => boolean) {
  let low = 0, high = leg.speed
  for (let k = 0; k < 42; k++) {
    const v = (low + high) / 2
    if (fits(v)) low = v
    else high = v
  }
  return low
}
// Fastest the boot can move relative to the runner anywhere in its travel: 7.557 m/s.
export const budget = fastestWhere(u => ramp(u, leg.drive) + u * DT + ramp(u, leg.brake) <= leg.end - leg.back)
// The stricter figure when contact happens at reach `r` (the boot rides 0.40 m ahead).
export const budgetAt = (r: number, f: number) => fastestWhere(u =>
  ramp(u, leg.drive) + u * DT * f <= r - leg.back && ramp(u, leg.brake) + u * DT * (1 - f) <= leg.end - r)

const pitch = regulation, goalX = pitch.length / 2
const neutral: ReadonlyMap<number, Ability> = new Map(possession.roles.map(r => [r.number, { peripheral: 0, lead: 1 }]))
const FORWARD = 'home-9', KEEPER = 'away-1', DEFENDER = 'away-5'

export type Condition = {
  keeper?: [number, number] // starting depth as a multiple of the keeper's own preferred step off the line
  defender?: 'none' | 'mixed' | 'always'
  gap?: [number, number] // defender's starting distance from the ball, metres
}
export const conditions: Record<string, Required<Condition>> = {
  familiar: { keeper: [.6, 1.2], defender: 'mixed', gap: [4, 8] },
  alone: { keeper: [.6, 1.2], defender: 'none', gap: [4, 8] }, // first stage of the curriculum
  // Held out. Never used for training or selection.
  'keeper-on-line': { keeper: [.1, .4], defender: 'mixed', gap: [4, 8] },
  'keeper-far-out': { keeper: [1.5, 2], defender: 'mixed', gap: [4, 8] },
  'defender-close': { keeper: [.6, 1.2], defender: 'always', gap: [2.5, 4] },
}

const runner = (id: string, team: 0 | 1, number: number, keeper: boolean, x: number, y: number, facing: number, pace: number): Runner =>
  ({ id, team, number, keeper, x, y, vx: pace * cos(facing), vy: pace * sin(facing), facing })

// The chance comes from the seed alone. Ball and forward share one stream,
// keeper and defender have their own, so a held-out condition changes only
// the player it names and leaves the rest of the chance where it was.
export function chance(seed: number, condition: Condition = {}) {
  const c = { ...conditions.familiar, ...condition }
  const u = makeRng(seed, 'chance')
  const range = 8 + 12 * u.next(), bearing = (2 * u.next() - 1) * .75
  const ball = { x: goalX - range * cos(bearing), y: range * sin(bearing) }
  const speed = 1 + 4 * u.next(), course = (2 * u.next() - 1) * Math.PI
  const away = atan2(ball.y, ball.x - goalX) // from the goal centre out through the ball
  const side = away + (2 * u.next() - 1) * 1.4, gap = 1.5 + 3.5 * u.next(), pace = 4 * u.next()
  const forward = runner(FORWARD, 0, 9, false, ball.x + gap * cos(side), ball.y + gap * sin(side), side + Math.PI, pace)

  const k = makeRng(seed, 'keeper')
  const scale = c.keeper[0] + (c.keeper[1] - c.keeper[0]) * k.next()
  const depth = goalX - ball.x, r = Math.hypot(depth, ball.y)
  const step = Math.max(.3, Math.max(1.1, Math.min(10, r * .2)) * scale)
  const kx = goalX - step * depth / r, ky = Math.max(-pitch.goalWidth * .45, Math.min(pitch.goalWidth * .45, step * ball.y / r))
  const keeper = runner(KEEPER, 1, 1, true, kx, ky, atan2(ball.y - ky, ball.x - kx), 0)

  const players = [forward, keeper]
  const d = makeRng(seed, 'defender')
  const coin = d.next(), turn = (2 * d.next() - 1) * 2, far = d.next(), run = 2 + 3 * d.next()
  if (c.defender === 'always' || (c.defender === 'mixed' && coin < .5)) {
    const reach = c.gap[0] + (c.gap[1] - c.gap[0]) * far
    let at = away + turn
    const place = () => ({ x: ball.x + reach * cos(at), y: ball.y + reach * sin(at) })
    // Chasing from behind or level with the ball, never already in the forward's shoes.
    if (Math.hypot(place().x - forward.x, place().y - forward.y) < 1.2) at = away - turn
    const p = place()
    players.push(runner(DEFENDER, 1, 5, false, p.x, p.y, at + Math.PI, run))
  }
  return { ball: { ...ball, vx: speed * cos(course), vy: speed * sin(course) }, players, range, bearing }
}

export type Swing = { raw: number, out: number, forward: number, phase: number }
// A leg can add at most `budget` to the runner's own speed along the swing.
// With `limit` the motor publishes no more than that, for every player on the
// pitch. Without it the swing is only measured. Nothing else changes.
// `own` keeps each player's latest sample, for a learner that senses its own body.
export function legs(limit: boolean, log: Swing[][], own?: Map<string, Swing>): Motor {
  return () => {
    const move = motor()
    let step = 0
    return (players, intents, field) => {
      const boots = move(players, intents, field)
      const row: Swing[] = []
      for (let i = 0; i < players.length; i++) {
        const p = players[i], b: Boot = boots[i]
        const forward = p.vx * cos(p.facing) + p.vy * sin(p.facing)
        const raw = b.swing
        if (limit && raw > budget + forward) b.swing = Math.max(0, budget + forward)
        row.push({ raw, out: b.swing, forward, phase: b.phase })
        own?.set(p.id, row[i])
      }
      log[step++ % 32] = row
      return boots
    }
  }
}

export type Arm = { kind: 'ordinary' } | { kind: 'learned', policy: Policy } | { kind: 'archived', actor: Actor }
export type Options = {
  limit: boolean, condition?: string | Condition, seconds?: number
  explore?: boolean, noise?: number, collect?: boolean, frames?: boolean | 'chance' // 'chance' stops at the decision, with no clip padding
  until?: number // with frames: record on to this second, so two recordings of one chance cover the same window
  // Settings of the forward's own hand-written brain, for a later study of the hand-written player.
  // `brain` is plain JSON merged into its options. `tune` is the game's research wrapper, in-process only.
  brain?: Partial<BrainOptions>, tune?: Tune
}
export type Result = {
  seed: number, goal: number, direct: number, first: number, end: 'goal' | 'out' | 'keeper' | 'cleared' | 'time', seconds: number
  touches: number, strikes: number, inBudget: number, inStrict: number, relative: number // largest boot speed relative to the runner
  shotSpeed: number, bootSpeed: number, run: number // last strike: ball speed, boot speed, runner's speed along the swing
  shotRange: number // distance from the goal centre at the last strike
  keeperTouch: number, defenderTouch: number, bursts: number, repeats: number, outside: number, decisions: number
  steps?: { agent: string[], tag: string[], tick: number[], obs: number[][], act: number[][], logp: number[], rew: number[], done: number[] }
  replay?: { frames: MatchFrame[], events: MatchEvent[], frameHits?: FrameImpact[] }
}

// The frozen 004 forward expects the 3v3 pitch, where the goal line is 16 m
// from the centre. Shift along the pitch only, as its coordinate check found.
// It takes over while the hand-written player is lining up a shot, at 10 Hz.
function archived(actor: Actor): ReturnType<Brain> {
  const shift = goalX - 16
  let view: Belief | undefined, held: Intent | undefined, since = 0
  const base = ordinary(0, belief => { view = belief })
  return sight => {
    const plan = base(sight)
    const b = view!
    if (plan.aim?.x !== goalX || !b.ball || b.restart) { held = undefined; return plan }
    if (!held || b.tick - since >= 2) {
      const local = { ...b, self: { ...b.self, x: b.self.x - shift }, ball: { ...b.ball, x: b.ball.x - shift } }
      const intent = finishAt(local, actor, { x: 16, y: plan.aim.y })
      held = { ...intent, target: { x: intent.target.x + shift, y: intent.target.y }, aim: plan.aim }
      since = b.tick
    }
    return held
  }
}

function ordinary(team: 0 | 1, see?: (belief: Belief) => void, setup?: Pick<Options, 'brain' | 'tune'>) {
  const { brain, tune } = setup ?? {}
  return squadBrain(team, 1, pitch, possession, neutral, undefined, false, see || brain || tune ? (support, options, player) => {
    const built = tune ? tune(support, { ...options, ...brain }, player) : { support, options: { ...options, ...brain } }
    return see ? { support: built.support, options: { ...built.options, record: belief => see(belief) } } : built
  } : undefined)()
}

export function episode(seed: number, arm: Arm, options: Options): Result {
  const condition = typeof options.condition === 'string' ? conditions[options.condition] : options.condition
  if (options.condition && !condition) throw new RangeError('Unknown condition ' + options.condition)
  const start = chance(seed, condition)
  const seconds = options.seconds ?? 8
  const players = start.players
  const { x, y, vx, vy } = start.ball
  const ball: Ball = { position: { x, y, z: 0 }, velocity: { x: vx, y: vy, z: 0 }, spin: { x: -vy / RADIUS, y: vx / RADIUS, z: 0 } }
  // The ball is already in open play. The forward's side played it last, long ago.
  const from: MatchState = {
    seed, tick: 0, players, spent: new Set(), score: [0, 0], ankles: new Map(), ball, eventCount: 0,
    boots: players.map(p => ({ x: p.x + OFFSET * cos(p.facing), y: p.y + OFFSET * sin(p.facing), swing: 0, phase: 0, plant: -1 as const })),
    last: { time: -10, kind: 'touch', team: 0, player: FORWARD, position: { x, y } },
  }
  const period: Period = { pitch, circle: pitch.circle, homeDirection: 1, opening: 0, offside: false,
    players: players.map(p => ({ ...p })), startTick: 0, score: [0, 0] }
  const steps: Step[] = []
  const own = new Map<string, Swing>()
  const home: Brain = () => {
    if (arm.kind === 'ordinary') return ordinary(0, undefined, options)
    if (arm.kind === 'archived') return archived(arm.actor)
    return learned(see => ordinary(0, see, options), {
      policy: arm.policy, pitch, sign: 1, explore: options.explore ?? !!options.collect,
      rng: makeRng(options.noise ?? 0, seed, 'explore'), record: options.collect ? s => steps.push(s) : undefined,
      stride: id => own.get(id)?.phase,
    })
  }
  const log: Swing[][] = []
  const metrics = collector(pitch)
  const out: Result = { seed, goal: 0, direct: 0, first: 0, end: 'time', seconds, touches: 0, strikes: 0, inBudget: 0, inStrict: 0,
    relative: 0, shotSpeed: 0, bootSpeed: 0, run: 0, shotRange: 0, keeperTouch: 0, defenderTouch: 0,
    bursts: 0, repeats: 0, outside: 0, decisions: 0 }
  const frames: MatchFrame[] = [], events: MatchEvent[] = []
  let frameHits: FrameImpact[] | undefined, anyone = false, over = false, extra = 0
  const until = options.frames === true ? options.until : undefined
  const length = until === undefined ? seconds : Math.max(seconds, until + .05)
  const clock = Math.round(seconds * TICK_HZ)
  for (const s of stream({ seed, seconds: length, period, motor: legs(options.limit, log, own), brains: [home, () => ordinary(1)] }, { from })) {
    metrics.frame(s.frame)
    metrics.events(s.events)
    if (options.frames) {
      frames.push(s.frame)
      events.push(...s.events)
      if (s.frameHits) (frameHits ??= []).push(...s.frameHits)
    }
    out.decisions += players.length
    if (s.frame.tick > clock) over = true // only a longer recording gets here: the chance itself ended on the clock
    if (over) {
      // Keep half a second after the chance is decided so a clip can breathe, or record on to `until`.
      if (until === undefined ? s.frame.restart || ++extra >= 10 : s.frame.tick >= until * TICK_HZ) break
      continue
    }
    for (const e of s.events) {
      if (e.kind === 'goal' || e.kind === 'out') {
        out.end = e.kind
        out.seconds = e.time
        if (e.kind === 'goal' && e.team === 0 && out.first) {
          out.goal = 1
          out.direct = out.keeperTouch || out.defenderTouch ? 0 : 1
        }
        over = true
        break
      }
      if (e.kind !== 'touch' && e.kind !== 'strike' && e.kind !== 'control') continue
      if (e.player !== FORWARD) {
        if (e.kind !== 'control') {
          if (e.player === KEEPER) out.keeperTouch++
          else out.defenderTouch++
        }
        // An opponent who controls or kicks the ball has ended the chance.
        if (e.kind !== 'touch') {
          out.end = e.player === KEEPER ? 'keeper' : 'cleared'
          out.seconds = e.time
          over = true
          break
        }
        anyone = true
        continue
      }
      if (e.kind === 'control') continue
      if (!anyone) out.first = 1
      anyone = true
      out.touches++
      if (e.kind !== 'strike') continue
      const at = e.time * TICK_HZ * substeps, step = Math.floor(at + 1e-7)
      const swing = log[step % 32]?.[0]
      if (!swing) throw new Error('Missing swing sample for a strike')
      const boot = Math.min(12, swing.out), relative = boot - swing.forward
      out.strikes++
      if (relative <= budget + 1e-9) out.inBudget++
      if (relative <= budgetAt(OFFSET, Math.max(0, Math.min(1, at - step))) + 1e-9) out.inStrict++
      out.relative = Math.max(out.relative, relative)
      out.shotSpeed = e.speed ?? 0
      out.bootSpeed = boot
      out.run = swing.forward
      out.shotRange = Math.hypot(goalX - e.position.x, e.position.y)
    }
    if (over && (options.frames !== true || (until === undefined && s.frame.restart))) break
  }
  const flags = metrics.result().flags[0]
  out.bursts = flags.contactBursts
  out.repeats = flags.repeatStrikes
  out.outside = flags.outside
  if (options.collect) {
    const n = steps.length
    out.steps = { agent: steps.map(s => s.agent), tag: steps.map(() => 'forward'), tick: steps.map(s => s.tick),
      obs: steps.map(s => s.obs), act: steps.map(s => s.act), logp: steps.map(s => s.logp),
      rew: steps.map((_, i) => i === n - 1 ? out.goal : 0), done: steps.map((_, i) => Number(i === n - 1)) }
  }
  if (options.frames) out.replay = { frames, events, ...(frameHits ? { frameHits } : {}) }
  return out
}

export type RecordRequest = { seed: number, arm: Arm, options: Options, label: string, caption?: string, out: string, experiment?: string }
export function record(q: RecordRequest) {
  const r = episode(q.seed, q.arm, { ...q.options, frames: true, collect: false, explore: false })
  const { frames, events, frameHits } = r.replay!
  const to = frames.at(-1)!.tick / TICK_HZ
  save(q.out, {
    meta: { env: '11v11', pitch, labels: [q.label, 'Goalkeeper'], hz: TICK_HZ, experiment: q.experiment ?? '07-finishing-vs-keeper', from: 0, to,
      score: frames.at(-1)!.score, label: q.label, ...(q.caption ? { caption: q.caption } : {}), focus: [FORWARD] },
    seed: q.seed, frames, events, ...(frameHits ? { frameHits } : {}),
  } as Parameters<typeof save>[1])
  delete r.replay
  return { ...r, frames: frames.length, to }
}

// JSON lines, in order: {"id", "op": "run" | "record" | "summarize" | "chance", ...}.
if (import.meta.main) {
  const write = (data: unknown) => new Promise<void>(done => process.stdout.write(JSON.stringify(data) + '\n', () => done()))
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue
    let id: unknown
    try {
      const q = JSON.parse(line)
      id = q.id
      const started = process.cpuUsage() // processor time, so a sleeping or throttled machine does not inflate the tally
      const result = q.op === 'run' ? (q.seeds as number[]).map(seed => episode(seed, q.arm, q.options))
        : q.op === 'record' ? record(q)
        : q.op === 'summarize' ? (s => ({ ...s, verdict: verdict(s) }))(summarize(q.diffs))
        : q.op === 'chance' ? chance(q.seed, typeof q.condition === 'string' ? conditions[q.condition] : q.condition)
        : q.op === 'spec' ? { budget, strict: budgetAt(OFFSET, .5), leg, obs: OBS, body: BODY, act: ACT, mirrorObs, mirrorAct, period: decisionTicks, conditions }
        : (() => { throw new Error('Unknown op ' + q.op) })()
      const used = process.cpuUsage(started)
      await write({ id, result, ms: (used.user + used.system) / 1000 })
    } catch (error) {
      await write({ id, error: error instanceof Error ? error.stack ?? error.message : String(error) })
    }
  }
}
