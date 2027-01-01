// Match check for the placed contact: one team with the option on, the same team with it off, on
// the same openings from both sides against the unchanged team. The design is cli.ts paired's. This
// file exists for two things the shared metrics do not count: shots on target, and how far a struck
// pass or shot leaves from its aim. Both need frames, so the games are played in this process.
// Research only. From the repository root, one process per shard (at most two at a time):
//   node --no-warnings research/rl/experiments/09-shot-placement/matches.ts play --env 11v11 --split validation \
//     --offset 6000000 --count 24 --seconds 300 --shard 0/2 --rows <rows-0.jsonl>
//   node --no-warnings research/rl/experiments/09-shot-placement/matches.ts summarize --rows <rows-0.jsonl>,<rows-1.jsonl> --out <file.json>
import { appendFileSync, existsSync, writeFileSync } from 'node:fs'
import { readRows } from '../../core/json-lines.ts'
import { parseArgs } from 'node:util'
import { RADIUS } from '../../../../src/physics/types.ts'
import { atan2, cos, sin } from '../../../../src/small-match/angles.ts'
import type { Pitch, Point } from '../../../../src/small-match/model.ts'
import { departure, departureFrames, isAimStrike } from './departure.ts'
import { play } from '../../core/arena.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import type { Env, TeamSpec } from '../../core/spec.ts'
import { summarizeColumns, verdict } from '../../core/stats.ts'

const wrap = (a: number) => atan2(sin(a), cos(a))
const angle = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
const round = (x: number) => +x.toFixed(4)

const counts = ['goals', 'conceded', 'shots', 'onTarget', 'shotsAgainst', 'onTargetAgainst', 'passes', 'direct', 'completed', 'turnovers',
  'contactBursts', 'repeatStrikes'] as const
type Count = typeof counts[number]
type TeamRow = Record<Count, number> & { outside: number, concentrated: number, passError: number[], shotError: number[], aimExclusions?: Record<string, number> }
type GameRow = { key: string, seed: number, labels: [string, string], score: [number, number], seconds: number, decisions: number, ms: number, teams: [TeamRow, TeamRow] }

// Legacy rows predate the decision-based sample. Do not silently pool the two definitions.
const hasCoverage = (row: GameRow) => row.teams.every(team => team.aimExclusions !== undefined)

async function played(env: Env, home: TeamSpec, away: TeamSpec, seed: number, seconds: number, key: string): Promise<GameRow> {
  const started = process.cpuUsage()
  const tape = departureFrames()
  const r = await play(env, home, away, seed, { seconds, events: true, onSample: tape.observe })
  const frames = tape.frames, events = r.events!, pitch: Pitch = r.pitch
  const teams = [0, 1].map(t => {
    const m = r.metrics[t], f = r.flags[t], other = r.metrics[1 - t]
    return { goals: r.score[t], conceded: r.score[1 - t], shots: m.shots, onTarget: 0, shotsAgainst: other.shots, onTargetAgainst: 0, passes: m.passes,
      direct: m.direct, completed: m.completed, turnovers: m.turnovers, contactBursts: f.contactBursts, repeatStrikes: f.repeatStrikes,
      outside: f.outside, concentrated: f.concentrated.length, passError: [] as number[], shotError: [] as number[], aimExclusions: {} }
  }) as [TeamRow, TeamRow]
  for (const e of events) {
    if (!isAimStrike(e)) continue
    const { line: d, aim, excluded } = departure(frames, events, tape.hits, e)
    if (excluded) {
      const skipped = teams[e.team].aimExclusions!
      const reason = e.action + ': ' + excluded
      skipped[reason] = (skipped[reason] ?? 0) + 1
    }
    if (e.action === 'shoot') {
      // On target: the line the ball leaves on crosses the goal line it is heading for between the posts.
      if (d && Math.abs(cos(d.direction)) > 1e-6) {
        const goalX = Math.sign(cos(d.direction)) * pitch.length / 2
        const y = d.from.y + (goalX - d.from.x) * Math.tan(d.direction)
        if (Math.abs(y) < pitch.goalWidth / 2 - RADIUS) { teams[e.team].onTarget++; teams[1 - e.team].onTargetAgainst++ }
      }
      if (d && aim) teams[e.team].shotError.push(round(wrap(d.direction - angle(e.position, aim))))
    } else if (d && aim) teams[e.team].passError.push(round(wrap(d.direction - angle(e.position, aim))))
  }
  const used = process.cpuUsage(started)
  return { key, seed, labels: r.labels, score: r.score, seconds: r.seconds, decisions: tape.count * frames[0].players.length,
    ms: (used.user + used.system) / 1000, teams }
}

const [command, ...rest] = process.argv.slice(2)
const { values: v } = parseArgs({ args: rest, options: {
  env: { type: 'string', default: '11v11' }, split: { type: 'string', default: 'validation' }, offset: { type: 'string', default: '6000000' },
  count: { type: 'string', default: '24' }, seconds: { type: 'string', default: '300' }, shard: { type: 'string', default: '0/1' },
  opponents: { type: 'string', default: 'mirror' }, rows: { type: 'string' }, out: { type: 'string' }, label: { type: 'string', default: '' } } })
const env = v.env as Env
// The option is named on every team, so a team means the same thing whatever the game's default is.
const off = { brain: { placeContact: false } }
const plain: TeamSpec = env === '11v11' ? { label: 'Hand-written', plan: 'possession', ...off } : { label: 'Hand-written', ...off }
const placed: TeamSpec = { ...plain, label: 'Hits its aim', brain: { placeContact: true } }
// The unchanged team it meets. `mirror` is the same team with the option off.
const rivals: Record<string, TeamSpec> = env === '11v11'
  ? { mirror: { label: 'Unchanged', plan: 'possession', ...off }, intensity: { label: 'intensity', plan: 'intensity', ...off },
    lowBlock: { label: 'low-block', plan: 'lowBlock', ...off } }
  : { mirror: { label: 'Unchanged', ...off } }

if (command === 'play') {
  const list = seeds('07-finishing-vs-keeper', v.split as Split, Number(v.count), Number(v.offset))
  const [shard, of] = v.shard!.split('/').map(Number)
  const done = new Set<string>()
  if (existsSync(v.rows!)) for await (const row of readRows<GameRow>(v.rows!)) {
    if (!hasCoverage(row)) throw new Error('Legacy aim sample. Start a separate rows file.')
    done.add(row.key)
  }
  for (const [i, seed] of list.entries()) {
    if (i % of !== shard) continue
    for (const name of v.opponents!.split(',')) {
      const rival = rivals[name]
      if (!rival) throw new RangeError('Unknown opponent ' + name)
      // Each arm from both sides. Against the mirror the option-off arm is one game seen from both sides.
      const fixtures: [string, TeamSpec, TeamSpec][] = [
        [`${name}:${seed}:on:home`, placed, rival], [`${name}:${seed}:on:away`, rival, placed],
        [`${name}:${seed}:off:home`, plain, rival], ...(name === 'mirror' ? [] : [[`${name}:${seed}:off:away`, rival, plain] as [string, TeamSpec, TeamSpec]]),
      ]
      for (const [key, home, away] of fixtures) {
        if (done.has(key)) continue
        appendFileSync(v.rows!, JSON.stringify(await played(env, home, away, seed, Number(v.seconds), key)) + '\n')
        console.error(key)
      }
    }
  }
} else if (command === 'summarize') {
  const rows = new Map<string, GameRow>()
  let measured: boolean | undefined
  for (const file of v.rows!.split(',')) {
    for await (const row of readRows<GameRow>(file)) {
      measured ??= hasCoverage(row)
      if (hasCoverage(row) !== measured) throw new Error('Cannot combine legacy and decision-based aim samples')
      rows.set(row.key, row)
    }
  }
  const names = [...new Set([...rows.keys()].map(k => k.split(':')[0]))]
  const spread = (xs: number[]) => {
    const sorted = xs.map(Math.abs).sort((a, b) => a - b)
    const quantile = (q: number) => sorted.length ? round(sorted[Math.floor(q * sorted.length)]) : null
    return { n: xs.length, median: quantile(.5), p90: quantile(.9), p95: quantile(.95) }
  }
  const games = [...rows.values()]
  const opponents: Record<string, unknown> = {}
  const out = { env, aimSample: measured ? 'open-play decision, two-frame estimate' : 'legacy', label: v.label, seconds: games[0].seconds, games: rows.size,
    simulatedMinutes: round(games.reduce((n, r) => n + r.seconds, 0) / 60), decisions: games.reduce((n, r) => n + r.decisions, 0),
    cpuSeconds: round(games.reduce((n, r) => n + r.ms, 0) / 1000), opponents }
  for (const name of names) {
    const list = [...new Set([...rows.keys()].filter(k => k.startsWith(name + ':')).map(k => Number(k.split(':')[1])))].sort((a, b) => a - b)
    // One row per arm, seed and side: the team under test in that game.
    const view = (seed: number, arm: 'on' | 'off', side: 0 | 1) => {
      const r = rows.get(`${name}:${seed}:${arm}:${side ? 'away' : 'home'}`) ?? (name === 'mirror' && arm === 'off' ? rows.get(`${name}:${seed}:off:home`) : undefined)
      if (!r) throw new Error(`Missing game ${name}:${seed}:${arm}:${side}`)
      return r.teams[side]
    }
    const on = list.flatMap(seed => [view(seed, 'on', 0), view(seed, 'on', 1)])
    const off = list.flatMap(seed => [view(seed, 'off', 0), view(seed, 'off', 1)])
    const total = (all: TeamRow[]) => {
      const aimExclusions: Record<string, number> = {}
      for (const row of all) for (const [reason, n] of Object.entries(row.aimExclusions ?? {}))
        aimExclusions[reason] = (aimExclusions[reason] ?? 0) + n
      return { aimExclusions: measured ? aimExclusions : undefined, ...Object.fromEntries(counts.map(c => [c, all.reduce((n, t) => n + t[c], 0)])), outside: round(Math.max(...all.map(t => t.outside))),
        concentrated: all.reduce((n, t) => n + t.concentrated, 0), passAimError: spread(all.flatMap(t => t.passError)), shotAimError: spread(all.flatMap(t => t.shotError)) }
    }
    // Per seed: the mean over sides of (option on minus option off). One seed is one independent unit.
    const paired = (delta: (a: TeamRow, b: TeamRow) => number) => list.map((_, i) =>
      delta(on[2 * i], off[2 * i]) / 2 + delta(on[2 * i + 1], off[2 * i + 1]) / 2)
    const [gd, ...stats] = summarizeColumns([
      paired((a, b) => a.goals - a.conceded - b.goals + b.conceded),
      ...counts.map(c => paired((a, b) => a[c] - b[c])),
    ])
    const diff = Object.fromEntries(counts.map((c, i) => {
      const s = stats[i]
      return [c, { mean: round(s.mean), ci95: s.ci95.map(round), boot95: s.boot95.map(round), gained: s.gained, equal: s.equal, lost: s.lost, verdict: verdict(s) }]
    }))
    opponents[name] = { seeds: { first: list[0], last: list.at(-1), count: list.length }, perTeamGames: 2 * list.length,
      on: total(on), off: total(off), diffPerTeamGame: { goalDifference: { mean: round(gd.mean), ci95: gd.ci95.map(round), boot95: gd.boot95.map(round), verdict: verdict(gd) }, ...diff } }
  }
  const text = JSON.stringify(out, null, 1) + '\n'
  if (v.out) writeFileSync(v.out, text)
  console.log(text)
} else throw new RangeError('Use play or summarize')
