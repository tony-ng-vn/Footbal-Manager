// Closed-loop branching harness for the release decision in 3v3.
//
// One team is "watched". At each of its release opportunities the harness
// copies the whole match (world, six private memories, legs) and plays every
// allowed choice forward for a fixed horizon with the hand-written players in
// charge afterwards. That gives the consequence of each choice from the very
// same moment. Three uses:
//   --mode oracle  take the best branch every time and keep playing: the ceiling
//   --mode go      always go, only log the branches: the room on the baseline's own path
//   --mode policy  follow a learned policy and log the branches on its own path
// Branch outcomes are training and analysis signals only. No player sees them.
//
//   node research/rl/experiments/03-release-timing-ppo/oracle.ts --mode oracle --split train --count 16 --out file.jsonl
import { readRows } from '../../core/json-lines.ts'
import { parseArgs } from 'node:util'
import { appendFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { stream, type MatchState } from '../../../../src/small-match/engine.ts'
import { motor, type Legs } from '../../../../src/small-match/movement.ts'
import { makeBrain, playerMemory } from '../../../../src/small-match/player.ts'
import { makeSupport } from '../../../../src/small-match/team.ts'
import { trackBall } from '../../../../src/small-match/perception/gaze.ts'
import { field, type Belief, type Brain, type Intent, type MatchEvent, type Team } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { collector } from '../../core/metrics.ts'
import { panel3 } from '../../core/plans.ts'
import { makeRng } from '../../core/rng.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'
import { blank, observe, remember, type Wait } from './features.ts'
import { choices, prepare, type Choice, type Params } from './policy.ts'

type Memory = ReturnType<typeof playerMemory>
type Snap = { state: MatchState, minds: Memory[], legs: Legs, waits: Wait[] }
type Hook = (index: number, view: Belief, plan: Intent, waits: Wait[]) => Choice
const LAST = 60 * TICK_HZ

// Stream a 3v3 match from the start or from a snapshot. `hook` is the watched
// team's release decision. `capture` receives a deep copy of everything a
// continuation needs, taken before the decisions of `captureTick`.
function* play(specs: [TeamSpec, TeamSpec], seed: number, team: Team, snap: Snap | undefined, hook: Hook,
  captureTick?: number, capture?: (snap: Snap) => void) {
  const live = snap ?? { minds: [] as Memory[], legs: new Map() as Legs, waits: Array.from({ length: 6 }, blank) }
  let created = 0
  const side = (t: Team): Brain => {
    const { profile, attention } = specs[t]
    const support = makeSupport(profile)
    return () => {
      const index = created++
      const memory = live.minds[index] ??= playerMemory()
      return makeBrain(support, {
        ...(attention === 'trackBall' ? { attention: trackBall } : {}),
        release: t === team ? (view, plan) => hook(index, view, plan, live.waits) : undefined,
      })(memory)
    }
  }
  yield* stream({ seed, seconds: 60, brains: [side(0), side(1)], motor: () => motor(live.legs) }, {
    from: snap?.state,
    before: capture && (state => {
      if (state.tick === captureTick) capture(structuredClone({ state, minds: live.minds, legs: live.legs, waits: live.waits }))
    }),
  })
}

// What the next seconds brought the watched team, counted by the shared metrics.
const fields = ['gf', 'ga', 'direct', 'turnovers', 'oppDirect', 'oppTurnovers', 'shots', 'shotsAgainst'] as const
type Counts = number[] // in the order of `fields`
function counts(c: ReturnType<typeof collector>, team: Team): Counts {
  const m = c.result().metrics, mine = m[team], theirs = m[1 - team]
  return [mine.goals, theirs.goals, mine.direct, mine.turnovers, theirs.direct, theirs.turnovers, mine.shots, theirs.shots]
}
export type Weights = { goal: number, direct: number, turnover: number }
export const value = (c: Counts, w: Weights) => w.goal * (c[0] - c[1]) + w.direct * c[2] - w.turnover * c[3]

export type Options = {
  mode: 'oracle' | 'go' | 'policy'
  choices: Choice[] // branches to compare, 'go' first
  horizon: number // seconds
  early: number // seconds: outcomes are also reported for this shorter window
  weights: Weights
  policy: Params // eligibility and the wait limit. In --mode policy also the behaviour
  branch: boolean // false: play only, no counterfactuals
  epsilon: number // --mode policy: probability of a uniformly random legal choice
  noise: number
}

export type Row = {
  tick: number, player: number, action: string, obs: number[]
  out: Record<string, { early: Counts, full: Counts }> // by choice
  chosen: Choice
}

export function game(seed: number, specs: [TeamSpec, TeamSpec], team: Team, o: Options) {
  const sign = team === 0 ? 1 : -1
  const policy = prepare(o.policy)
  const rng = makeRng('oracle', o.noise, seed, team)
  const prefix: MatchEvent[] = []
  const metrics = collector(field)
  const rows: Row[] = []
  let branches = 0

  // The module's own logic (release.ts), with the choice left to `pick`.
  const decide = (index: number, view: Belief, plan: Intent, waits: Wait[], pick: (obs: number[]) => Choice): Choice => {
    if (!policy.eligible(plan.action)) return 'go'
    const obs = observe(view, plan, sign, field, waits[index])
    const choice = policy.free(obs) ? pick(obs) : 'go'
    remember(waits[index], view.tick, obs, choice !== 'go')
    return choice
  }

  // Play one choice forward from a snapshot. Everything after it is the hand-written "go".
  function rollout(snap: Snap, forced: Map<number, Choice>, until: number) {
    const copy = structuredClone(snap), t = copy.state.tick, events: MatchEvent[] = []
    const hook: Hook = (index, view, plan, waits) =>
      decide(index, view, plan, waits, () => view.tick === t ? forced.get(index) ?? 'go' : 'go')
    let first = true
    for (const s of play(specs, seed, team, copy, hook)) {
      // The first sample repeats the snapshot's own tick. Its events are already in the prefix.
      if (!first) events.push(...s.events)
      first = false
      if (s.frame.tick >= until) break
    }
    branches++
    return events
  }

  function outcome(events: MatchEvent[], t: number) {
    const c = collector(field)
    c.events(prefix)
    const base = counts(c, team), cut = t / TICK_HZ + o.early
    c.events(events.filter(e => e.time <= cut))
    const early = counts(c, team).map((v, i) => v - base[i])
    c.events(events.filter(e => e.time > cut))
    const full = counts(c, team).map((v, i) => v - base[i])
    return { early, full }
  }

  let snap!: Snap
  let pending: { index: number, action: string, obs: number[] }[] = []
  {
    // Kickoff: nothing to decide, only the first snapshot.
    const run = play(specs, seed, team, undefined, () => 'go', 0, s => { snap = s })
    const { frame, events } = run.next().value!
    prefix.push(...events); metrics.events(events); metrics.frame(frame)
    run.return(undefined)
  }
  for (;;) {
    const t = snap.state.tick
    // Settle this tick's opportunities one at a time, in player order.
    const resolved = new Map<number, Choice>()
    for (const { index, action, obs } of pending) {
      const out: Row['out'] = {}
      if (o.branch) for (const choice of o.choices) {
        out[choice] = outcome(rollout(snap, new Map(resolved).set(index, choice), Math.min(LAST, t + o.horizon * TICK_HZ)), t)
      }
      let chosen: Choice = 'go'
      if (o.mode === 'oracle') {
        // Leave the hand-written choice only for a strictly better outcome.
        for (const choice of o.choices) if (value(out[choice].full, o.weights) > value(out[chosen].full, o.weights) + 1e-9) chosen = choice
      } else if (o.mode === 'policy') {
        const legal = policy.outputs
        chosen = rng.next() < o.epsilon ? choices[Math.floor(rng.next() * legal)] : choices[policy.choose(obs, rng, false).choice]
      }
      resolved.set(index, chosen)
      rows.push({ tick: t, player: index, action, obs, out, chosen })
    }
    if (t === LAST) break
    // Play tick t for real with the settled choices, then look one tick ahead
    // for the next opportunities. The look-ahead changes nothing that is kept.
    pending = []
    let next!: Snap
    const hook: Hook = (index, view, plan, waits) => decide(index, view, plan, waits, obs => {
      if (view.tick === t) return resolved.get(index)!
      pending.push({ index, action: plan.action, obs })
      return 'go'
    })
    const run = play(specs, seed, team, snap, hook, t + 1, s => { next = s })
    run.next()
    const { frame, events } = run.next().value!
    run.return(undefined)
    prefix.push(...events); metrics.events(events); metrics.frame(frame)
    snap = next
  }
  const result = metrics.result()
  return { seed, team, labels: [specs[0].label, specs[1].label], score: snap.state.score, ...result, branches, rows }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values: v } = parseArgs({ options: {
    mode: { type: 'string', default: 'oracle' }, split: { type: 'string', default: 'train' },
    offset: { type: 'string', default: '0' }, count: { type: 'string', default: '8' },
    opponent: { type: 'string', default: 'baseline' }, choices: { type: 'string', default: 'go,delay,reconsider' },
    horizon: { type: 'string', default: '10' }, early: { type: 'string', default: '3' },
    kicks: { type: 'string', default: 'pass,shoot,carry' }, 'max-wait': { type: 'string', default: '1' },
    goal: { type: 'string', default: '1' }, direct: { type: 'string', default: '0.05' }, turnover: { type: 'string', default: '0.1' },
    policy: { type: 'string' }, epsilon: { type: 'string', default: '0' }, noise: { type: 'string', default: '0' },
    'no-branch': { type: 'boolean' }, out: { type: 'string' },
  } })
  const opponent = v.opponent === 'baseline' ? panel3.baseline : panel3.heldOut.find(s => s.label === v.opponent)
  if (!opponent) throw new RangeError('Unknown opponent ' + v.opponent)
  let params: Params = { kicks: v.kicks!.split(','), maxWait: Number(v['max-wait']) }
  let learner: TeamSpec = panel3.baseline
  if (v.policy) {
    // Take the behaviour, the eligible kicks and the wait limit from a frozen spec.
    learner = readSpec(v.policy)
    params = learner.modules![0].params as Params
  }
  const options: Options = {
    mode: v.mode as Options['mode'], choices: v.choices!.split(',') as Choice[], horizon: Number(v.horizon), early: Number(v.early),
    weights: { goal: Number(v.goal), direct: Number(v.direct), turnover: Number(v.turnover) }, policy: params,
    branch: !v['no-branch'], epsilon: Number(v.epsilon), noise: Number(v.noise),
  }
  if (options.choices[0] !== 'go' || options.choices.some(c => !choices.includes(c))) throw new RangeError('Choices start with go')
  const done = new Set<string>()
  const out = v.out && resolve(v.out)
  if (out && existsSync(out)) {
    for await (const row of readRows<{ seed: number, team: number }>(out)) done.add(row.seed + ':' + row.team)
  }
  if (out) mkdirSync(dirname(out), { recursive: true })
  const started = performance.now()
  let games = 0
  for (const seed of seeds('03-release-timing-ppo', v.split as Split, Number(v.count), Number(v.offset))) {
    for (const team of [0, 1] as const) {
      if (done.has(seed + ':' + team)) continue
      const began = performance.now()
      const specs: [TeamSpec, TeamSpec] = team === 0 ? [{ label: learner.label, profile: learner.profile }, opponent] : [opponent, { label: learner.label, profile: learner.profile }]
      const result = { ...game(seed, specs, team, options), mode: options.mode, opponent: opponent.label, ms: performance.now() - began }
      const line = JSON.stringify(result)
      if (out) appendFileSync(out, line + '\n'); else console.log(line)
      games++
      if (games % 8 === 0) console.error(`${games} games, ${((performance.now() - started) / 1000).toFixed(0)} s`)
    }
  }
  console.error(`${games} games in ${((performance.now() - started) / 1000).toFixed(1)} s`)
}
