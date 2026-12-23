// Physical invariants of learned players. Every arm plays the same openings
// against the same hand-written opponent with frames kept, and every tick of
// every player is checked against the shared motor and gaze limits. A learned
// player and a hand-written player must stay inside exactly the same bounds.
// Research only. Run from the repository root:
//   node research/rl/evals/audit/invariants.ts [--n3 6] [--n11 2] [--drill 40] [--out file]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { DT } from '../../../../src/physics/types.ts'
import { substeps } from '../../../../src/small-match/engine.ts'
import { bodyRadius, field, running, swingLimit, type MatchFrame, type Pitch } from '../../../../src/small-match/model.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import { play, type SightFrame } from '../../core/arena.ts'
import { readSpec, type Env, type TeamSpec } from '../../core/spec.ts'
import { budget, episode, type Arm } from '../../experiments/07-finishing-vs-keeper/drill.ts'

const { values: v } = parseArgs({ options: {
  n3: { type: 'string', default: '6' }, n11: { type: 'string', default: '2' }, drill: { type: 'string', default: '40' },
  seconds11: { type: 'string', default: '300' }, out: { type: 'string' },
} })

// Audit seed sub-block (1,140,000,000 and up): invariants use these offsets.
const SEED3 = 1_140_100_000, SEED11 = 1_140_110_000, SEED_DRILL = 1_140_120_000

// Limits per 20 Hz observation. The motor runs `substeps` times per tick, so
// every per-substep bound is multiplied by the substep count.
const tick = substeps * DT
export const limits = {
  speed: running.speed, // m/s, capped after steering and after contact
  turn: running.turn * tick, // rad per tick, torso
  accel: running.acceleration * tick, // m/s per tick for a runner with no contact in the tick
  swing: 12, // m/s, the motor's boot-speed cap
  swingRate: swingLimit.acceleration * tick, // m/s per tick
  // Gaze limits restated from src/small-match/perception/gaze.ts (not exported there).
  gazeStep: 400 * Math.PI / 180 * tick, // rad per tick relative to the torso
  gazeReach: 105 * Math.PI / 180, // rad either side of the torso
}
const EPS = 1e-9
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (a: number, r: number) => Math.max(-r, Math.min(r, a))

export type Tally = {
  playerTicks: number, freeTicks: number, contactTicks: number, placements: number, gazeTicks: number
  maxSpeed: number, maxTurn: number, maxAccelFree: number, maxAccelContact: number
  maxSwing: number, maxSwingRise: number, maxSwingFall: number, maxGazeStep: number, maxGazeOffset: number
  requestedSwingMax: number, turnClipped: number, swingClipped: number
  exceed: { speed: number, turn: number, accelFree: number, swing: number, swingRate: number, gazeStep: number, gazeReach: number }
}
const blank = (): Tally => ({ playerTicks: 0, freeTicks: 0, contactTicks: 0, placements: 0, gazeTicks: 0,
  maxSpeed: 0, maxTurn: 0, maxAccelFree: 0, maxAccelContact: 0, maxSwing: 0, maxSwingRise: 0, maxSwingFall: 0,
  maxGazeStep: 0, maxGazeOffset: 0, requestedSwingMax: 0, turnClipped: 0, swingClipped: 0,
  exceed: { speed: 0, turn: 0, accelFree: 0, swing: 0, swingRate: 0, gazeStep: 0, gazeReach: 0 } })

// The motor pairs runners closer than one diameter plus a substep's travel
// each; over a whole tick both can close by a tick's travel. Posts likewise.
const contactRange = 2 * bodyRadius + 2 * running.speed * DT + 2 * running.speed * tick + .05
const postRange = bodyRadius + running.speed * DT + running.speed * tick + .05
function posts(pitch: Pitch) {
  return [-1, 1].flatMap(sx => [-1, 1].map(sy => ({ x: sx * pitch.length / 2, y: sy * pitch.goalWidth / 2 })))
}

// Check one team in a run of consecutive frames. `slewFallFree`: the drill's
// leg limit may cut the published swing instantly, so only rises are bounded there.
export function check(frames: readonly MatchFrame[], team: 0 | 1, pitch: Pitch, into: Tally, slewFallFree = false) {
  const goalPosts = posts(pitch)
  for (let t = 1; t < frames.length; t++) {
    const a = frames[t - 1], b = frames[t]
    if (b.tick !== a.tick + 1) continue
    const ga = (a as SightFrame).gaze, gb = (b as SightFrame).gaze
    for (let i = 0; i < b.players.length; i++) {
      const p = b.players[i], q = a.players[i]
      if (p.team !== team || p.id !== q.id) continue
      into.playerTicks++
      // A referee placement (a new period) moves a runner further than it can run.
      if (Math.hypot(p.x - q.x, p.y - q.y) > running.speed * tick + 1e-6) { into.placements++; continue }
      const speed = Math.hypot(p.vx, p.vy)
      into.maxSpeed = Math.max(into.maxSpeed, speed)
      if (speed > limits.speed + EPS) into.exceed.speed++
      const turn = Math.abs(wrap(p.facing - q.facing))
      into.maxTurn = Math.max(into.maxTurn, turn)
      if (turn > limits.turn + EPS) into.exceed.turn++
      // Requested against achieved: the motor clips the request in both arms.
      const asked = a.intents[i]
      if (Math.abs(wrap(asked.facing - q.facing)) > limits.turn + EPS) into.turnClipped++
      into.requestedSwingMax = Math.max(into.requestedSwingMax, asked.swing)
      if (asked.swing > limits.swing + EPS) into.swingClipped++
      const dv = Math.hypot(p.vx - q.vx, p.vy - q.vy)
      const near = (f: MatchFrame, r: typeof p) => f.players.some(o => o.id !== r.id && Math.hypot(o.x - r.x, o.y - r.y) < contactRange) ||
        goalPosts.some(g => Math.hypot(g.x - r.x, g.y - r.y) < postRange)
      if (near(a, q) || near(b, p)) {
        into.contactTicks++
        into.maxAccelContact = Math.max(into.maxAccelContact, dv / tick)
      } else {
        into.freeTicks++
        into.maxAccelFree = Math.max(into.maxAccelFree, dv / tick)
        if (dv > limits.accel + 1e-7) into.exceed.accelFree++
      }
      const s1 = b.boots[i].swing, s0 = a.boots[i].swing
      into.maxSwing = Math.max(into.maxSwing, s1)
      if (s1 > limits.swing + EPS) into.exceed.swing++
      into.maxSwingRise = Math.max(into.maxSwingRise, s1 - s0)
      into.maxSwingFall = Math.max(into.maxSwingFall, s0 - s1)
      if (s1 - s0 > limits.swingRate + 1e-7 || (!slewFallFree && s0 - s1 > limits.swingRate + 1e-7)) into.exceed.swingRate++
      if (ga && gb) {
        // The sensor turns the gaze before each observation:
        // g1 = f1 + clamp(clamp(g0 - f1, reach) + step-limited move, reach).
        const offset = Math.abs(wrap(gb[i] - p.facing))
        into.gazeTicks++
        into.maxGazeOffset = Math.max(into.maxGazeOffset, offset)
        if (offset > limits.gazeReach + EPS) into.exceed.gazeReach++
        const move = Math.abs(wrap(gb[i] - p.facing - clamp(wrap(ga[i] - p.facing), limits.gazeReach)))
        into.maxGazeStep = Math.max(into.maxGazeStep, move)
        if (move > limits.gazeStep + 1e-7) into.exceed.gazeStep++
      }
    }
  }
  return into
}

export function merge(a: Tally, b: Tally): Tally {
  const out = blank()
  for (const k of Object.keys(out) as (keyof Tally)[]) {
    if (k === 'exceed') continue
    const x = a[k] as number, y = b[k] as number
    ;(out as any)[k] = k.startsWith('max') || k === 'requestedSwingMax' ? Math.max(x, y) : x + y
  }
  for (const k of Object.keys(out.exceed) as (keyof Tally['exceed'])[]) out.exceed[k] = a.exceed[k] + b.exceed[k]
  return out
}

const X = 'research/rl/experiments/'
const spec = (s: string | TeamSpec) => typeof s === 'string' ? readSpec(s) : s
export const arms3: [string, string | TeamSpec][] = [
  ['hand-written', { label: 'hand-written' }],
  ['hand-written track-ball (hand-written gaze)', { label: 'track-ball', attention: 'trackBall' }],
  ['02 pass value', X + '02-pass-choice-value/specs/final.json'],
  ['03 release timing', X + '03-release-timing-ppo/specs/final.json'],
  ['04 press or cover', X + '04-press-or-cover/specs/final.json'],
  ['05 off-ball', X + '05-offball-mappo/specs/final.json'],
  ['06 learned gaze', X + '06-learned-gaze/specs/final.json'],
  ['08 league champion', X + '08-selfplay-league/specs/final.json'],
  ['09 place contact', X + '09-shot-placement/specs/placed-3v3.json'],
  ['10 look around', X + '10-scan-rule/specs/around3.json'],
]
export const arms11: [string, string | TeamSpec][] = [
  ['hand-written', { label: 'possession', plan: 'possession' }],
  ['01 evolved plan', X + '01-coach-plan-es/specs/final.json'],
  ['03 release timing', X + '03-release-timing-ppo/specs/final-11v11.json'],
  ['04 press or cover', X + '04-press-or-cover/specs/final-11v11.json'],
  ['05 off-ball', X + '05-offball-mappo/specs/transfer-11v11.json'],
  ['06 learned gaze', X + '06-learned-gaze/specs/final11.json'],
  ['08 league DNA', X + '08-selfplay-league/specs/transfer-11v11.json'],
  ['09 place contact', X + '09-shot-placement/specs/placed-11v11.json'],
  ['10 look around', X + '10-scan-rule/specs/around.json'],
]

// The sensing settings a spec can change. A module cannot: build() accepts
// only hook names, and none of them sets the view cone or the sighting delay.
function sensing(s: TeamSpec) {
  return { attention: s.attention ?? 'torso', peripheral: s.peripheral ?? 0, abilities: s.abilities ? 'custom' : 'plan default',
    lookAround: s.lookAround ?? s.brain?.lookAround ?? false, placeContact: s.brain?.placeContact ?? false,
    hooks: (s.modules ?? []).flatMap(m => Array.isArray(m.hook) ? m.hook : [m.hook]) }
}

async function arm(env: Env, label: string, s: TeamSpec, opponent: TeamSpec, seeds: number[], seconds: number) {
  const mine = blank(), theirs = blank()
  let games = 0, strikes = 0, maxStrike = 0, ms = 0
  for (const [k, seed] of seeds.entries()) {
    const side = (k % 2) as 0 | 1 // alternate ends and kickoffs
    const r = await play(env, side ? opponent : s, side ? s : opponent, seed, { seconds, frames: true, gaze: true })
    const pitch = env === '3v3' ? field : regulation
    check(r.frames!, side, pitch, mine)
    check(r.frames!, (1 - side) as 0 | 1, pitch, theirs)
    for (const e of r.events!) if (e.kind === 'strike' && e.team === side) { strikes++; maxStrike = Math.max(maxStrike, e.speed ?? 0) }
    games++
    ms += r.ms
  }
  console.error(`${env} ${label}: ${games} games, ${(ms / 1000).toFixed(1)} s`)
  return { label, env, games, seconds, sensing: sensing(s), arm: mine, opponent: theirs, strikes, maxStrikeBallSpeed: maxStrike }
}

async function main() {
  const n3 = Number(v.n3), n11 = Number(v.n11), nd = Number(v.drill), s11 = Number(v.seconds11)
  const seeds3 = Array.from({ length: n3 }, (_, i) => SEED3 + i), seeds11 = Array.from({ length: n11 }, (_, i) => SEED11 + i)
  const rows = []
  for (const [label, s] of arms3) rows.push(await arm('3v3', label, spec(s), { label: 'hand-written opponent' }, seeds3, 60))
  for (const [label, s] of arms11) rows.push(await arm('11v11', label, spec(s), { label: 'intensity', plan: 'intensity' }, seeds11, s11))

  // 07: the finishing drill, both forwards under the research leg limit.
  const weights = JSON.parse(readFileSync(X + '07-finishing-vs-keeper/weights/final-legal.json', 'utf8'))
  const drillArms: [string, Arm][] = [['07 hand-written forward', { kind: 'ordinary' }],
    ['07 learned forward', { kind: 'learned', policy: { net: weights.net } }]]
  const drill = []
  for (const [label, a] of drillArms) {
    const forward = blank(), keeper = blank()
    let strikes = 0, inBudget = 0, relative = 0, goals = 0
    for (let i = 0; i < nd; i++) {
      const r = episode(SEED_DRILL + i, a, { limit: true, frames: true })
      check(r.replay!.frames, 0, regulation, forward, true)
      check(r.replay!.frames, 1, regulation, keeper, true)
      strikes += r.strikes; inBudget += r.inBudget; relative = Math.max(relative, r.relative); goals += r.goal
    }
    console.error(`drill ${label}: ${nd} chances`)
    drill.push({ label, chances: nd, goals, forward, keeper, strikes, strikesWithinLegBudget: inBudget,
      maxBootSpeedRelativeToRunner: relative, legBudget: budget })
  }

  const all = [...rows.flatMap(r => [r.arm, r.opponent]), ...drill.flatMap(d => [d.forward, d.keeper])]
  const exceedances = all.reduce((sum, t) => sum + Object.values(t.exceed).reduce((a, b) => a + b, 0), 0)
  const legBreaches = drill.reduce((s, d) => s + d.strikes - d.strikesWithinLegBudget, 0)
  const out = { limits, contactRange, postRange, seeds: { '3v3': [seeds3[0], seeds3.at(-1)], '11v11': [seeds11[0], seeds11.at(-1)],
    drill: [SEED_DRILL, SEED_DRILL + nd - 1] }, seconds11: s11, exceedances, legBreaches, rows, drill }
  const text = JSON.stringify(out, (_, x) => typeof x === 'number' && !Number.isInteger(x) ? +x.toPrecision(6) : x, 1)
  if (v.out) { mkdirSync(dirname(v.out), { recursive: true }); writeFileSync(v.out, text + '\n'); console.error('wrote ' + v.out) }
  else console.log(text)
  console.error(`exceedances ${exceedances}, leg-limit breaches ${legBreaches}`)
}

if (process.argv[1]?.endsWith('invariants.ts')) await main()
