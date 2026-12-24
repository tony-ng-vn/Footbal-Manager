// Finishing eval, 3v3 part: experiment 07's frozen finisher in whole 3v3 minutes on fresh openings.
// The design is 07's transfer check (transfer.ts): per opening, two ordinary sides, then the learned
// side from both ends against an ordinary side. The correction is active only while a player's own
// plan is a shot at goal. Every player on the pitch has the same leg. Research only.
//
// Arms: which frozen weights the learned side uses, and the leg everyone plays with. The game has no
// leg limit, so the `free` rows are how the game plays. `legal:legal` repeats 07's check on new seeds.
//
// From the repository root, at most two shards at a time:
//   node --no-warnings research/rl/evals/finishing/small.ts play --first 1130300000 --count 2000 --shard 0/2 \
//     --rows artifacts/rl-evals/evals-finishing/small/rows-0.jsonl
//   node --no-warnings research/rl/evals/finishing/small.ts summarize --rows <a>,<b> --out <file.json>
//   node --no-warnings research/rl/evals/finishing/small.ts placed --first 1130390000 --count 50   # placeContact identity check
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { TICK_HZ } from '../../../../src/types.ts'
import { stream, substeps } from '../../../../src/small-match/engine.ts'
import { field, type Brain, type MatchEvent, type MatchFrame } from '../../../../src/small-match/model.ts'
import { makeBrain } from '../../../../src/small-match/player.ts'
import { support } from '../../../../src/small-match/team.ts'
import { collector } from '../../core/metrics.ts'
import { summarize, verdict } from '../../core/stats.ts'
import { budget, legs, type Swing } from '../../experiments/07-finishing-vs-keeper/drill.ts'
import { learned, type Policy } from '../../experiments/07-finishing-vs-keeper/forward.ts'

const round = (x: number, d = 4) => +x.toFixed(d)
const weightsDir = new URL('../../experiments/07-finishing-vs-keeper/weights/', import.meta.url)
const policies: Record<string, Policy> = {}
const policy = (name: string): Policy => (policies[name] ??= { net: JSON.parse(readFileSync(new URL(`final-${name}.json`, weightsDir), 'utf8')).net })
// weights:leg
export const arms = ['legal:legal', 'legal:free', 'unlimited:free', 'unlimited:legal'] as const
type ArmKey = typeof arms[number]

type Side = { goals: number, conceded: number, shots: number, strikes: number, inside: number, bursts: number, repeats: number, outside: number }
function minute(seed: number, policies: [Policy | undefined, Policy | undefined], limit: boolean, brainOptions?: { placeContact?: boolean }) {
  const own = new Map<string, Swing>()
  const brain = (team: 0 | 1): Brain => () => {
    const p = policies[team]
    if (!p) return makeBrain(support, brainOptions)()
    const sign = team === 0 ? 1 : -1
    return learned(see => makeBrain(support, { ...brainOptions, record: belief => see(belief) })(), {
      policy: p, pitch: field, sign, stride: id => own.get(id)?.phase,
      active: (belief, base) => base.aim?.x === sign * field.length / 2 && !belief.restart && !!belief.ball,
    })
  }
  const log: Swing[][] = [], metrics = collector(field)
  const strikes = [0, 0], inside = [0, 0], shots = [0, 0]
  let index: Map<string, number> | undefined, score: [number, number] = [0, 0], events = 0, last: MatchFrame | undefined
  const goals: MatchEvent[] = []
  for (const s of stream({ seed, seconds: 60, brains: [brain(0), brain(1)], motor: legs(limit, log, own) })) {
    index ??= new Map(s.frame.players.map((p, i) => [p.id, i]))
    metrics.frame(s.frame)
    metrics.events(s.events)
    score = s.frame.score
    last = s.frame
    events += s.events.length
    for (const e of s.events) {
      if (e.kind === 'goal') goals.push(e)
      if (e.kind !== 'strike') continue
      const swing = log[Math.floor(e.time * TICK_HZ * substeps + 1e-7) % 32]?.[index.get(e.player!)!]
      if (!swing) continue
      const boot = Math.min(12, swing.out)
      strikes[e.team]++
      if (boot - swing.forward <= budget + 1e-9) inside[e.team]++
      if (boot >= 6) shots[e.team]++
    }
  }
  const { flags } = metrics.result()
  const side = (t: 0 | 1): Side => ({ goals: score[t], conceded: score[1 - t], shots: shots[t], strikes: strikes[t], inside: inside[t],
    bursts: flags[t].contactBursts, repeats: flags[t].repeatStrikes, outside: round(flags[t].outside, 3) })
  return { score, sides: [side(0), side(1)] as [Side, Side], events, goals: goals.map(g => round(g.time, 2)), ticks: last?.tick ?? 0 }
}

type Row = { key: string, seed: number, arm: ArmKey | 'base:legal' | 'base:free', side?: 0 | 1, score: [number, number], sides: [Side, Side], goals: number[], cpu: number }

const [command, ...rest] = process.argv.slice(2)
const { values: v } = parseArgs({ args: rest, options: {
  first: { type: 'string' }, count: { type: 'string', default: '100' }, shard: { type: 'string', default: '0/1' },
  rows: { type: 'string' }, out: { type: 'string' }, arms: { type: 'string', default: arms.join(',') },
  reproduce: { type: 'boolean' } } }) // --reproduce: experiment 07's own transfer openings, as a check only

if (command === 'play') {
  const first = Number(v.first), count = Number(v.count)
  const check = v.reproduce && first >= 770_100_000 && first + count - 1 <= 770_100_999 && v.arms === 'legal:legal'
  if (!check && !(first >= 1_130_000_000 && first + count - 1 <= 1_139_999_999)) throw new RangeError('Seeds must come from the 1,130,000,000 sub-block')
  const [shard, of] = v.shard!.split('/').map(Number)
  const done = new Set<string>()
  if (existsSync(v.rows!)) for (const line of readFileSync(v.rows!, 'utf8').split('\n')) if (line) done.add(JSON.parse(line).key)
  const chosen = v.arms!.split(',') as ArmKey[]
  for (let i = 0; i < count; i++) {
    if (i % of !== shard) continue
    const seed = first + i, lines: string[] = []
    const add = (key: string, make: () => Omit<Row, 'cpu' | 'key'>) => {
      if (done.has(key)) return
      const t = process.cpuUsage(), r = make(), u = process.cpuUsage(t)
      lines.push(JSON.stringify({ key, ...r, cpu: round((u.user + u.system) / 1e6, 3) }))
    }
    for (const leg of ['legal', 'free'] as const) {
      if (!chosen.some(a => a.endsWith(':' + leg))) continue
      add(`${seed}:base:${leg}`, () => ({ seed, arm: `base:${leg}`, ...minute(seed, [undefined, undefined], leg === 'legal') }))
    }
    for (const a of chosen) {
      const [weights, leg] = a.split(':'), p = policy(weights)
      for (const side of [0, 1] as const)
        add(`${seed}:${a}:${side}`, () => ({ seed, arm: a, side, ...minute(seed, side ? [undefined, p] : [p, undefined], leg === 'legal') }))
    }
    if (lines.length) appendFileSync(v.rows!, lines.join('\n') + '\n')
  }
} else if (command === 'summarize') {
  const rows = new Map<string, Row>()
  for (const file of v.rows!.split(',')) for (const line of readFileSync(file, 'utf8').split('\n')) if (line) { const r: Row = JSON.parse(line); rows.set(r.key, r) }
  const all = [...rows.values()], seeds = [...new Set(all.map(r => r.seed))].sort((a, b) => a - b)
  const out: Record<string, unknown> = { env: '3v3', seconds: 60, openings: seeds.length, seeds: [seeds[0], seeds.at(-1)], games: all.length,
    cpuSeconds: round(all.reduce((n, r) => n + r.cpu, 0), 1),
    note: 'Per opening: the learned side from both ends against an ordinary side, minus two ordinary sides on the same opening and leg. One opening is one unit.',
    arms: {} }
  const pack = (d: number[]) => { const s = summarize(d); return { mean: round(s.mean), ci95: s.ci95.map(x => round(x)), boot95: s.boot95.map(x => round(x)),
    gained: s.gained, equal: s.equal, lost: s.lost, signP: +s.signP.toPrecision(3), verdict: verdict(s) } }
  for (const a of arms) {
    const leg = a.split(':')[1]
    const list = seeds.filter(s => rows.has(`${s}:${a}:0`) && rows.has(`${s}:${a}:1`) && rows.has(`${s}:base:${leg}`))
    if (!list.length) continue
    const g = (s: number, side: 0 | 1) => rows.get(`${s}:${a}:${side}`)!.sides[side]
    const b = (s: number) => rows.get(`${s}:base:${leg}`)!.sides
    const sum = (f: (x: Side) => number, pick: (s: number) => Side[]) => list.reduce((n, s) => n + pick(s).reduce((m, x) => m + f(x), 0), 0)
    const learnedSides = (s: number) => [g(s, 0), g(s, 1)], ordinarySides = (s: number) => b(s)
    const block = (pick: (s: number) => Side[]) => ({ goals: sum(x => x.goals, pick), conceded: sum(x => x.conceded, pick), shots: sum(x => x.shots, pick),
      strikes: sum(x => x.strikes, pick), strikesInBudget: sum(x => x.inside, pick), bursts: sum(x => x.bursts, pick), repeats: sum(x => x.repeats, pick),
      outside: Math.max(...list.flatMap(s => pick(s).map(x => x.outside))) })
    const learnedTotal = block(learnedSides), ordinaryTotal = block(ordinarySides)
    ;(out.arms as Record<string, unknown>)[a] = {
      weights: `final-${a.split(':')[0]}.json`, leg: leg === 'legal' ? 'legal leg for every player' : 'no leg limit (the game)', openings: list.length,
      goalDifference: pack(list.map(s => (g(s, 0).goals - g(s, 0).conceded + g(s, 1).goals - g(s, 1).conceded) / 2)),
      goalsFor: pack(list.map(s => (g(s, 0).goals - b(s)[0].goals + g(s, 1).goals - b(s)[1].goals) / 2)),
      goalsAgainst: pack(list.map(s => (g(s, 0).conceded - b(s)[0].conceded + g(s, 1).conceded - b(s)[1].conceded) / 2)),
      shots: pack(list.map(s => (g(s, 0).shots - b(s)[0].shots + g(s, 1).shots - b(s)[1].shots) / 2)),
      learnedSide: { ...learnedTotal, goalsPerShot: round(learnedTotal.goals / Math.max(1, learnedTotal.shots)), perGame: round(learnedTotal.goals / (2 * list.length)) },
      ordinarySides: { ...ordinaryTotal, goalsPerShot: round(ordinaryTotal.goals / Math.max(1, ordinaryTotal.shots)), perGame: round(ordinaryTotal.goals / (2 * list.length)) },
    }
  }
  const text = JSON.stringify(out, null, 1) + '\n'
  if (v.out) writeFileSync(v.out, text)
  console.log(text)
} else if (command === 'placed') {
  // 09 found that 3v3 never reaches the code placeContact changes. Check it on fresh openings.
  const first = Number(v.first), count = Number(v.count)
  let same = 0
  for (let i = 0; i < count; i++) {
    const a = minute(first + i, [undefined, undefined], false), b = minute(first + i, [undefined, undefined], false, { placeContact: true })
    if (JSON.stringify(a) === JSON.stringify(b)) same++
  }
  console.log(JSON.stringify({ check: 'placeContact in 3v3', openings: count, identical: same }))
} else throw new RangeError('Use play, summarize or placed')
