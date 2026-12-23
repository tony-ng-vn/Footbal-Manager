// Finishing eval, drill part: experiment 07's chances on fresh seeds from this eval's sub-block,
// every arm on the same chances, and a closer look at every shot. Research only.
//
// The chance, the leg rule, the learned correction and the loop are experiment 07's
// (research/rl/experiments/07-finishing-vs-keeper/drill.ts). The loop is copied here for one
// reason: the drill hard-codes the defending side, and the keeper check varies it through the
// game's own configuration (plan, view cone, the brain's options). `check` proves the copy plays
// exactly what drill.ts plays when the defending side is left alone.
//
// From the repository root, at most two shards at a time:
//   node --no-warnings research/rl/evals/finishing/chances.ts check --count 200
//   node --no-warnings research/rl/evals/finishing/chances.ts play --first 1130100000 --count 10000 \
//     --panel familiar --shard 0/2 --rows artifacts/rl-evals/evals-finishing/drill/familiar-0.jsonl
//   node --no-warnings research/rl/evals/finishing/chances.ts summarize --rows <a.jsonl>,<b.jsonl> --out <file.json>
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { DT, RADIUS, type Ball } from '../../../../src/physics/types.ts'
import { OFFSET } from '../../../../src/possession.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { atan2, cos, sin } from '../../../../src/small-match/angles.ts'
import { stream, substeps, type MatchState } from '../../../../src/small-match/engine.ts'
import type { Belief, Brain, FrameImpact, MatchEvent, MatchFrame, Period } from '../../../../src/small-match/model.ts'
import { possession, intensity, type Plan } from '../../../../src/eleven/coaching.ts'
import { squadBrain, type Ability, type BrainOptions } from '../../../../src/eleven/decisions.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import { lowBlock } from '../../core/plans.ts'
import { collector } from '../../core/metrics.ts'
import { makeRng } from '../../core/rng.ts'
import { summarize, verdict } from '../../core/stats.ts'
import { budget, budgetAt, chance, conditions, episode as drillEpisode, legs, type Arm, type Condition, type Result, type Swing }
  from '../../experiments/07-finishing-vs-keeper/drill.ts'
import { learned, type Policy } from '../../experiments/07-finishing-vs-keeper/forward.ts'

const pitch = regulation, goalX = pitch.length / 2, post = pitch.goalWidth / 2
const FORWARD = 'home-9', KEEPER = 'away-1'
const round = (x: number, d = 4) => +x.toFixed(d)
const wrap = (a: number) => atan2(sin(a), cos(a))

// The defending side, through settings the game already has. Nothing here changes a rule.
export type Defence = {
  plan?: 'possession' | 'intensity' | 'lowBlock' // whose roles and pressing the defender uses
  keeper?: Partial<Ability> // the keeper's view cone offset and pass lead
  brain?: Pick<BrainOptions, 'lookAround' | 'placeContact'> // brain options for the whole defending side
}
const plans: Record<string, Plan> = { possession, intensity, lowBlock }
const neutralFor = (plan: Plan) => new Map(plan.roles.map(r => [r.number, { peripheral: 0, lead: 1 }]))

// The forward's arm by name. Weights are experiment 07's frozen files.
const weightsDir = new URL('../../experiments/07-finishing-vs-keeper/weights/', import.meta.url)
const policies: Record<string, Policy> = {}
const policy = (name: 'legal' | 'unlimited'): Policy =>
  (policies[name] ??= { net: JSON.parse(readFileSync(new URL(`final-${name}.json`, weightsDir), 'utf8')).net })
export type ArmName = 'hand' | 'place' | 'legal' | 'unlimited' | 'place+legal' | 'place+unlimited'
export const armNames: ArmName[] = ['hand', 'place', 'legal', 'unlimited', 'place+legal', 'place+unlimited']
export function arm(name: ArmName): { arm: Arm, brain?: Partial<BrainOptions> } {
  const place = name.startsWith('place') ? { brain: { placeContact: true } } : {}
  const weights = name.endsWith('legal') ? 'legal' : name.endsWith('unlimited') ? 'unlimited' : undefined
  return { arm: weights ? { kind: 'learned', policy: policy(weights) } : { kind: 'ordinary' }, ...place }
}

// Panels: experiment 07's drill conditions, and the same familiar chances against a defending
// side set up differently through the game's configuration.
export const panels: Record<string, { condition: string, defence?: Defence, note: string }> = {
  familiar: { condition: 'familiar', note: "Experiment 07's familiar condition: keeper 0.6 to 1.2 of his step off the line, a chasing defender on half the chances" },
  'keeper-on-line': { condition: 'keeper-on-line', note: 'Drill condition: keeper starts 0.1 to 0.4 of his step off the line' },
  'keeper-far-out': { condition: 'keeper-far-out', note: 'Drill condition: keeper starts 1.5 to 2.0 of his step off the line' },
  'defender-close': { condition: 'defender-close', note: 'Drill condition: a defender always, starting 2.5 to 4 m from the ball' },
  'keeper-narrow-cone': { condition: 'familiar', defence: { keeper: { peripheral: .2 } }, note: 'Keeper view cone offset +0.2 (narrower peripheral field)' },
  'keeper-wide-cone': { condition: 'familiar', defence: { keeper: { peripheral: -.2 } }, note: 'Keeper view cone offset -0.2 (wider peripheral field)' },
  'keeper-reference': { condition: 'familiar', defence: { keeper: { peripheral: -.08, lead: 1 } }, note: "The game's reference keeper abilities (peripheral -0.08, lead 1)" },
  'keeper-looks-around': { condition: 'familiar', defence: { brain: { lookAround: true } }, note: "Defending side with the game's lookAround option (experiment 10) on" },
  'defence-places-contact': { condition: 'familiar', defence: { brain: { placeContact: true } }, note: "Defending side with the game's placeContact option (experiment 09) on" },
  'intensity-defence': { condition: 'familiar', defence: { plan: 'intensity' }, note: "Defending side uses the game's intensity plan (roles, line and pressing)" },
  'low-block-defence': { condition: 'familiar', defence: { plan: 'lowBlock' }, note: 'Defending side uses the research low-block plan (held out everywhere)' },
}

function ordinary(team: 0 | 1, see?: (belief: Belief) => void, brain?: Partial<BrainOptions>, defence?: Defence) {
  const plan = plans[defence?.plan ?? 'possession'], abilities = neutralFor(plan)
  if (team === 1 && defence?.keeper) abilities.set(1, { peripheral: 0, lead: 1, ...defence.keeper })
  const extra = team === 0 ? brain : defence?.brain
  return squadBrain(team, 1, pitch, plan, abilities, undefined, false, see || extra ? (support, options) => {
    const built = { support, options: { ...options, ...extra } }
    return see ? { support: built.support, options: { ...built.options, record: (belief: Belief) => see(belief) } } : built
  } : undefined)()
}

type Strike = { time: number, boot: number, run: number, speed: number, x: number, y: number }
export type Shot = {
  time: number, range: number, speed: number, boot: number, run: number
  keeperGap?: number // keeper's distance from the ball's starting line, at the strike, if he is ahead of the ball
  cross?: number // where the starting line meets the goal line, from the centre
  onTarget?: 0 | 1
  aimError?: number // departure minus the request's aim, radians; positive is away from the goal's centre
  outcome: 'goal' | 'saved' | 'blocked' | 'wide' | 'high' | 'post-out' | 'other'
  woodwork: 0 | 1
  keeperFromBall: number
}
export type Row = {
  key: string, panel: string, arm: ArmName, limit: boolean, seed: number
  range: number, bearing: number, ballSpeed: number, toward: number, defender: 0 | 1
  goal: number, direct: number, end: Result['end'], seconds: number, strikes: number, inBudget: number, bursts: number, repeats: number,
  shots: number, firstShot?: number, shot?: Shot, decisions: number
}

// Experiment 07's episode with the defending side configurable. Every line that decides play is
// drill.ts's; the additions only record the forward's strikes for the closer look.
// `blindStride`: the learned forward does not get its stride phase (it reads zero), as a game hook
// without access to the motor's gait would give it. A probe for the match hook, not a panel.
export function episode(seed: number, a: { arm: Arm, brain?: Partial<BrainOptions> },
  options: { limit: boolean, condition: string, defence?: Defence, blindStride?: boolean }) {
  const condition: Condition = conditions[options.condition]
  if (!condition) throw new RangeError('Unknown condition ' + options.condition)
  const start = chance(seed, condition)
  const seconds = 8
  const players = start.players
  const { x, y, vx, vy } = start.ball
  const ball: Ball = { position: { x, y, z: 0 }, velocity: { x: vx, y: vy, z: 0 }, spin: { x: -vy / RADIUS, y: vx / RADIUS, z: 0 } }
  const from: MatchState = {
    seed, tick: 0, players, spent: new Set(), score: [0, 0], ankles: new Map(), ball, eventCount: 0,
    boots: players.map(p => ({ x: p.x + OFFSET * cos(p.facing), y: p.y + OFFSET * sin(p.facing), swing: 0, phase: 0, plant: -1 as const })),
    last: { time: -10, kind: 'touch', team: 0, player: FORWARD, position: { x, y } },
  }
  const period: Period = { pitch, circle: pitch.circle, homeDirection: 1, opening: 0, offside: false,
    players: players.map(p => ({ ...p })), startTick: 0, score: [0, 0] }
  const own = new Map<string, Swing>()
  const { arm: kind, brain } = a
  const home: Brain = () => {
    if (kind.kind === 'ordinary') return ordinary(0, undefined, brain)
    if (kind.kind !== 'learned') throw new RangeError('This eval plays the ordinary and learned forwards only')
    return learned(see => ordinary(0, see, brain), {
      policy: kind.policy, pitch, sign: 1, explore: false,
      rng: makeRng(0, seed, 'explore'), stride: id => options.blindStride ? undefined : own.get(id)?.phase,
    })
  }
  const log: Swing[][] = []
  const metrics = collector(pitch)
  const out = { goal: 0, direct: 0, first: 0, end: 'time' as Result['end'], seconds, touches: 0, strikes: 0, inBudget: 0, inStrict: 0,
    relative: 0, shotSpeed: 0, bootSpeed: 0, run: 0, shotRange: 0, keeperTouch: 0, defenderTouch: 0, decisions: 0 }
  const frames: MatchFrame[] = [], events: MatchEvent[] = [], strikes: Strike[] = []
  let frameHits: FrameImpact[] | undefined, anyone = false, over = false, extra = 0
  const clock = Math.round(seconds * TICK_HZ)
  for (const s of stream({ seed, seconds, period, motor: legs(options.limit, log, own),
    brains: [home, () => ordinary(1, undefined, undefined, options.defence)] }, { from })) {
    metrics.frame(s.frame)
    metrics.events(s.events)
    frames.push(s.frame)
    events.push(...s.events)
    if (s.frameHits) (frameHits ??= []).push(...s.frameHits)
    out.decisions += players.length
    if (s.frame.tick > clock) over = true
    if (over) {
      if (s.frame.restart || ++extra >= 10) break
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
      strikes.push({ time: e.time, boot, run: swing.forward, speed: e.speed ?? 0, x: e.position.x, y: e.position.y })
    }
    if (over && s.frame.restart) break
  }
  const flags = metrics.result().flags[0]
  return { start, out, flags, frames, events, frameHits, strikes }
}

// Where the shot went. A shot is the forward's last strike with the boot at 6 m/s or more, as in 07.
function look(played: ReturnType<typeof episode>): { shots: number, firstShot?: number, shot?: Shot } {
  const { out, frames, events, frameHits, strikes } = played
  const powered = strikes.filter(s => s.boot >= 6 && s.time <= out.seconds + 1e-9)
  if (!powered.length) return { shots: 0 }
  const s = powered.at(-1)!, first = frames[0].tick
  const i = Math.min(frames.length - 1, Math.floor(s.time * TICK_HZ + 1e-9) - first)
  const keeper = frames[i].players.find(p => p.id === KEEPER)!
  const shot: Shot = { time: round(s.time, 3), range: round(Math.hypot(goalX - s.x, s.y), 3), speed: round(s.speed, 3), boot: round(s.boot, 3),
    run: round(s.run, 3), outcome: 'other', woodwork: 0, keeperFromBall: round(Math.hypot(keeper.x - s.x, keeper.y - s.y), 3) }
  const contact = (e: MatchEvent) => e.kind === 'touch' || e.kind === 'strike' || e.kind === 'control'
  const a = frames[i + 1]?.ball, c = frames[i + 2]?.ball
  const touched = events.some(e => e.player !== FORWARD && contact(e) && e.time > s.time && e.time <= (first + i + 2) / TICK_HZ + 1e-9)
  if (a && c && !touched && Math.hypot(c.x - a.x, c.y - a.y) > .05) {
    const dx = c.x - a.x, dy = c.y - a.y, direction = atan2(dy, dx)
    if ((keeper.x - a.x) * dx + (keeper.y - a.y) * dy > 0) shot.keeperGap = round(Math.abs((keeper.x - a.x) * dy - (keeper.y - a.y) * dx) / Math.hypot(dx, dy), 3)
    if (dx > .02) {
      shot.cross = round(a.y + (goalX - a.x) * dy / dx, 3)
      shot.onTarget = Math.abs(shot.cross) < post - RADIUS ? 1 : 0
    } else shot.onTarget = 0
    const aim = frames[i].intents[frames[i].players.findIndex(p => p.id === FORWARD)]?.aim
    if (aim && aim.x === goalX) shot.aimError = round(wrap(direction - atan2(aim.y - s.y, aim.x - s.x)) * (aim.y < 0 ? -1 : 1), 4)
  }
  const after = events.filter(e => e.time > s.time + 1e-9 && e.time <= out.seconds + 1e-9)
  if (frameHits?.some(h => h.time > s.time && h.time <= out.seconds + 1e-9)) shot.woodwork = 1
  const by = (id: (p: string) => boolean) => after.some(e => contact(e) && e.player !== undefined && id(e.player))
  if (out.goal) shot.outcome = 'goal'
  else if (by(p => p === KEEPER)) shot.outcome = 'saved'
  else if (by(p => p.startsWith('away-'))) shot.outcome = 'blocked'
  else if (by(p => p === FORWARD)) shot.outcome = 'other'
  else if (out.end === 'out') {
    const e = events.find(e => e.kind === 'out' && Math.abs(e.time - out.seconds) < 1e-9)!
    if (Math.abs(e.position.x) >= goalX - .5) {
      // Over the goal line: wide of a post, or between the posts and so over the bar.
      shot.outcome = Math.abs(e.position.y) > post ? 'wide' : 'high'
      if (shot.woodwork) shot.outcome = 'post-out'
    }
  }
  return { shots: powered.length, firstShot: round(powered[0].time, 3), shot }
}

export function row(panel: string, name: ArmName, limit: boolean, seed: number): Row {
  const p = panels[panel]
  const played = episode(seed, arm(name), { limit, condition: p.condition, defence: p.defence })
  const { start, out, flags } = played
  const v = start.ball, f = start.players[0]
  const speed = Math.hypot(v.vx, v.vy)
  // Positive when the ball rolls towards where the forward starts.
  const toward = speed ? ((f.x - v.x) * v.vx + (f.y - v.y) * v.vy) / (Math.hypot(f.x - v.x, f.y - v.y) * speed) : 0
  return { key: `${panel}:${name}:${limit ? 'legal' : 'free'}:${seed}`, panel, arm: name, limit, seed,
    range: round(start.range, 3), bearing: round(start.bearing, 4), ballSpeed: round(speed, 3), toward: round(toward, 3),
    defender: start.players.length > 2 ? 1 : 0, goal: out.goal, direct: out.direct, end: out.end, seconds: round(out.seconds, 3),
    strikes: out.strikes, inBudget: out.inBudget, bursts: flags.contactBursts, repeats: flags.repeatStrikes, decisions: out.decisions, ...look(played) }
}

// ---------------------------------------------------------------- summaries
const quantile = (xs: number[], q: number) => xs.length ? round([...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))], 3) : null
const mean = (xs: number[]) => xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length, 4) : null
const share = (n: number, d: number) => d ? round(n / d, 4) : null

export function totals(rows: Row[]) {
  const shots = rows.flatMap(r => r.shot ? [r.shot] : [])
  const lined = shots.filter(s => s.onTarget !== undefined), gapped = shots.filter(s => s.keeperGap !== undefined)
  const aimed = shots.filter(s => s.aimError !== undefined)
  const count = (o: Shot['outcome']) => shots.filter(s => s.outcome === o).length
  return {
    chances: rows.length, directGoals: rows.reduce((n, r) => n + r.direct, 0), goals: rows.reduce((n, r) => n + r.goal, 0),
    directPer100: round(100 * rows.reduce((n, r) => n + r.direct, 0) / rows.length, 2),
    chancesWithShot: shots.length, shotsAll: rows.reduce((n, r) => n + r.shots, 0),
    onTarget: share(lined.filter(s => s.onTarget).length, lined.length), onTargetMeasured: lined.length,
    directPerShot: share(rows.filter(r => r.shot && r.direct).length, shots.length),
    outcomes: { goal: count('goal'), saved: count('saved'), blocked: count('blocked'), wide: count('wide'), high: count('high'),
      postOut: count('post-out'), other: count('other') },
    keeperGap: { n: gapped.length, median: quantile(gapped.map(s => s.keeperGap!), .5), mean: mean(gapped.map(s => s.keeperGap!)) },
    aimError: { n: aimed.length, medianAbs: quantile(aimed.map(s => Math.abs(s.aimError!)), .5), p90Abs: quantile(aimed.map(s => Math.abs(s.aimError!)), .9),
      medianOutside: quantile(aimed.map(s => s.aimError!), .5) },
    crossFromCentre: quantile(lined.filter(s => s.onTarget).map(s => Math.abs(s.cross!)), .5),
    shotTime: { median: quantile(shots.map(s => s.time), .5), mean: mean(shots.map(s => s.time)) },
    firstShotTime: quantile(rows.flatMap(r => r.firstShot === undefined ? [] : [r.firstShot]), .5),
    shotRange: quantile(shots.map(s => s.range), .5), ballSpeed: quantile(shots.map(s => s.speed), .5), runAtShot: quantile(shots.map(s => s.run), .5),
    keeperFromBall: quantile(shots.map(s => s.keeperFromBall), .5),
    strikes: rows.reduce((n, r) => n + r.strikes, 0), strikesInBudget: rows.reduce((n, r) => n + r.inBudget, 0),
    chancesWithBurst: rows.filter(r => r.bursts).length, repeatStrikes: rows.reduce((n, r) => n + r.repeats, 0),
  }
}

// Candidate minus baseline on the same chances, per 100 chances.
export function pair(a: Row[], b: Row[], value: (r: Row) => number = r => r.direct) {
  const base = new Map(b.map(r => [r.seed, r]))
  const diffs = a.filter(r => base.has(r.seed)).map(r => 100 * (value(r) - value(base.get(r.seed)!)))
  if (!diffs.length) return { n: 0 }
  const s = summarize(diffs)
  return { n: s.n, diff: round(s.mean, 2), ci95: s.ci95.map(x => round(x, 2)), boot95: s.boot95.map(x => round(x, 2)),
    gained: s.gained, lost: s.lost, verdict: verdict(s) }
}

export const bands = {
  distance: [[8, 11], [11, 14], [14, 17], [17, 20.001]] as [number, number][],
  angle: [[0, .25], [.25, .5], [.5, .7501]] as [number, number][], // |bearing| from the goal's centre line, radians
  ballSpeed: [[1, 2], [2, 3], [3, 4], [4, 5.001]] as [number, number][],
}
export const slice = {
  distance: (r: Row, [lo, hi]: [number, number]) => r.range >= lo && r.range < hi,
  angle: (r: Row, [lo, hi]: [number, number]) => Math.abs(r.bearing) >= lo && Math.abs(r.bearing) < hi,
  ballSpeed: (r: Row, [lo, hi]: [number, number]) => r.ballSpeed >= lo && r.ballSpeed < hi,
}

// ---------------------------------------------------------------- command line
const [command, ...rest] = process.argv.slice(2)
if (import.meta.main) {
  const { values: v } = parseArgs({ args: rest, options: {
    first: { type: 'string' }, count: { type: 'string', default: '200' }, panel: { type: 'string', default: 'familiar' },
    arms: { type: 'string', default: armNames.join(',') }, legs: { type: 'string', default: 'free,legal' },
    shard: { type: 'string', default: '0/1' }, rows: { type: 'string' }, out: { type: 'string' } } })
  if (command === 'check') {
    // The copied loop must play exactly what drill.ts plays with the defending side left alone.
    // Experiment 07's own validation seeds: a reproduction check, not a score.
    const list = Array.from({ length: Number(v.count) }, (_, i) => 760_000_000 + i)
    let n = 0
    for (const name of armNames) for (const limit of [false, true]) for (const condition of ['familiar', 'defender-close']) for (const seed of list) {
      const a = arm(name)
      const mine = episode(seed, a, { limit, condition }).out
      const theirs = drillEpisode(seed, a.arm, { limit, condition, brain: a.brain })
      for (const k of Object.keys(mine) as (keyof typeof mine)[]) {
        if (k === 'decisions') continue
        if (mine[k] !== theirs[k]) throw new Error(`Mismatch ${name} ${limit} ${condition} ${seed} ${k}: ${mine[k]} vs ${theirs[k]}`)
      }
      n++
    }
    console.log(JSON.stringify({ check: 'copied loop equals drill.ts', episodes: n }))
  } else if (command === 'play') {
    const first = Number(v.first), count = Number(v.count)
    if (!(first >= 1_130_000_000 && first + count - 1 <= 1_139_999_999)) throw new RangeError('Seeds must come from the 1,130,000,000 sub-block')
    if (!panels[v.panel!]) throw new RangeError('Unknown panel ' + v.panel)
    const [shard, of] = v.shard!.split('/').map(Number)
    const done = new Set<string>()
    if (existsSync(v.rows!)) for (const line of readFileSync(v.rows!, 'utf8').split('\n')) if (line) done.add(JSON.parse(line).key)
    const names = v.arms!.split(',') as ArmName[], legList = v.legs!.split(',').map(l => l === 'legal')
    let buffer: string[] = [], cpu = process.cpuUsage()
    for (let i = 0; i < count; i++) {
      if (i % of !== shard) continue
      const seed = first + i
      for (const limit of legList) for (const name of names) {
        const key = `${v.panel}:${name}:${limit ? 'legal' : 'free'}:${seed}`
        if (done.has(key)) continue
        buffer.push(JSON.stringify(row(v.panel!, name, limit, seed)))
      }
      if (buffer.length >= 240) { appendFileSync(v.rows!, buffer.join('\n') + '\n'); buffer = [] }
    }
    if (buffer.length) appendFileSync(v.rows!, buffer.join('\n') + '\n')
    const used = process.cpuUsage(cpu)
    console.error(JSON.stringify({ panel: v.panel, shard: v.shard, cpuSeconds: round((used.user + used.system) / 1e6, 1) }))
  } else if (command === 'summarize') {
    const rows = new Map<string, Row>()
    for (const file of v.rows!.split(',')) for (const line of readFileSync(file, 'utf8').split('\n')) if (line) { const r: Row = JSON.parse(line); rows.set(r.key, r) }
    const all = [...rows.values()]
    const out: Record<string, unknown> = { rows: all.length, seeds: [all.reduce((m, r) => Math.min(m, r.seed), Infinity), all.reduce((m, r) => Math.max(m, r.seed), 0)],
      simulatedSeconds: round(all.reduce((n, r) => n + r.seconds, 0), 0), decisions: all.reduce((n, r) => n + r.decisions, 0), panels: {} }
    for (const panel of [...new Set(all.map(r => r.panel))]) {
      const pick = (name: ArmName, limit: boolean) => all.filter(r => r.panel === panel && r.arm === name && r.limit === limit).sort((a, b) => a.seed - b.seed)
      const legsOut: Record<string, unknown> = {}
      for (const limit of [false, true]) {
        const present = armNames.filter(n => pick(n, limit).length)
        if (!present.length) continue
        const hand = pick('hand', limit)
        const arms = Object.fromEntries(present.map(n => [n, totals(pick(n, limit))]))
        const comparisons: Record<string, unknown> = {}
        const vs = (a: ArmName, b: ArmName) => { if (pick(a, limit).length && pick(b, limit).length) comparisons[`${a} - ${b}`] = pair(pick(a, limit), pick(b, limit)) }
        for (const n of present) if (n !== 'hand') vs(n, 'hand')
        vs('unlimited', 'legal'); vs('legal', 'place'); vs('unlimited', 'place')
        vs('place+legal', 'legal'); vs('place+legal', 'place'); vs('place+unlimited', 'unlimited'); vs('place+unlimited', 'place')
        // Goals clear of a contact burst: a chance with any burst scores nothing for either arm (07's strict count).
        const strict: Record<string, unknown> = {}
        for (const n of present) if (n !== 'hand') strict[`${n} - hand`] = pair(pick(n, limit), hand, r => r.bursts ? 0 : r.direct)
        const breakdown: Record<string, unknown> = {}
        for (const [dim, list] of Object.entries(bands) as [keyof typeof bands, [number, number][]][]) {
          breakdown[dim] = list.map(band => {
            const inBand = (rs: Row[]) => rs.filter(r => slice[dim](r, band))
            return { band, chances: inBand(hand).length,
              directPer100: Object.fromEntries(present.map(n => [n, round(100 * inBand(pick(n, limit)).reduce((s, r) => s + r.direct, 0) / Math.max(1, inBand(hand).length), 2)])),
              minusHand: Object.fromEntries(present.filter(n => n !== 'hand').map(n => [n, pair(inBand(pick(n, limit)), inBand(hand))])) }
          })
        }
        breakdown.defender = [0, 1].map(d => {
          const sel = (rs: Row[]) => rs.filter(r => r.defender === d)
          return { defender: d ? 'present' : 'absent', chances: sel(hand).length,
            directPer100: Object.fromEntries(present.map(n => [n, round(100 * sel(pick(n, limit)).reduce((s, r) => s + r.direct, 0) / Math.max(1, sel(hand).length), 2)])),
            minusHand: Object.fromEntries(present.filter(n => n !== 'hand').map(n => [n, pair(sel(pick(n, limit)), sel(hand))])) }
        })
        breakdown.rolling = [0, 1].map(t => {
          const sel = (rs: Row[]) => rs.filter(r => (r.toward > 0 ? 1 : 0) === t)
          return { ball: t ? 'rolling towards the forward' : 'rolling away or across', chances: sel(hand).length,
            directPer100: Object.fromEntries(present.map(n => [n, round(100 * sel(pick(n, limit)).reduce((s, r) => s + r.direct, 0) / Math.max(1, sel(hand).length), 2)])),
            minusHand: Object.fromEntries(present.filter(n => n !== 'hand').map(n => [n, pair(sel(pick(n, limit)), sel(hand))])) }
        })
        legsOut[limit ? 'legal leg' : 'no leg limit (the game)'] = { arms, comparisons, strictNoBurst: strict, breakdown }
      }
      ;(out.panels as Record<string, unknown>)[panel] = { note: panels[panel]?.note, ...legsOut }
    }
    const text = JSON.stringify(out, null, 1) + '\n'
    if (v.out) writeFileSync(v.out, text)
    else console.log(text)
  } else throw new RangeError('Use check, play or summarize')
}
