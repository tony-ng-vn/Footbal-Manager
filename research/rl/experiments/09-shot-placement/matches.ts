// Match check for the placed contact: one team with the option on, the same team with it off, on
// the same openings from both sides against the unchanged team. The design is cli.ts paired's. This
// file exists for two things the shared metrics do not count: shots on target, and how far a struck
// pass or shot leaves from its aim. Both need frames, so the games are played in this process.
// Research only. From the repository root, one process per shard (at most two at a time):
//   node --no-warnings research/rl/experiments/09-shot-placement/matches.ts play --env 11v11 --split validation \
//     --offset 6000000 --count 24 --seconds 300 --shard 0/2 --rows <rows-0.jsonl>
//   node --no-warnings research/rl/experiments/09-shot-placement/matches.ts summarize --rows <rows-0.jsonl>,<rows-1.jsonl> --out <file.json>
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { RADIUS } from '../../../../src/physics/types.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { atan2, cos, sin } from '../../../../src/small-match/angles.ts'
import type { MatchEvent, MatchFrame, Pitch, Point } from '../../../../src/small-match/model.ts'
import { play } from '../../core/arena.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import type { Env, TeamSpec } from '../../core/spec.ts'
import { summarize, verdict } from '../../core/stats.ts'

const wrap = (a: number) => atan2(sin(a), cos(a))
const angle = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
const round = (x: number) => +x.toFixed(4)

const counts = ['goals', 'conceded', 'shots', 'onTarget', 'shotsAgainst', 'onTargetAgainst', 'passes', 'direct', 'completed', 'turnovers',
  'contactBursts', 'repeatStrikes'] as const
type Count = typeof counts[number]
type TeamRow = Record<Count, number> & { outside: number, concentrated: number, passError: number[], shotError: number[] }
type GameRow = { key: string, seed: number, labels: [string, string], score: [number, number], seconds: number, decisions: number, ms: number, teams: [TeamRow, TeamRow] }

// Where a struck ball went, from the two frames after the strike, unless someone else touched it by then.
function departure(frames: readonly MatchFrame[], events: readonly MatchEvent[], e: MatchEvent) {
  const first = frames[0].tick, i = Math.floor(e.time * TICK_HZ + 1e-9) - first
  const a = frames[i + 1]?.ball, c = frames[i + 2]?.ball
  if (i < 0 || !a || !c || Math.hypot(c.x - a.x, c.y - a.y) < .05) return
  const until = (first + i + 2) / TICK_HZ + 1e-9
  if (events.some(o => o !== e && (o.kind === 'touch' || o.kind === 'strike') && o.time > e.time - 1e-9 && o.time <= until)) return
  const index = frames[i].players.findIndex(p => p.id === e.player)
  return { from: a, direction: atan2(c.y - a.y, c.x - a.x), aim: frames[i].intents[index]?.aim }
}

async function played(env: Env, home: TeamSpec, away: TeamSpec, seed: number, seconds: number, key: string): Promise<GameRow> {
  const started = process.cpuUsage()
  const r = await play(env, home, away, seed, { seconds, frames: true })
  const frames = r.frames!, events = r.events!, pitch: Pitch = r.pitch
  const teams = [0, 1].map(t => {
    const m = r.metrics[t], f = r.flags[t], other = r.metrics[1 - t]
    return { goals: r.score[t], conceded: r.score[1 - t], shots: m.shots, onTarget: 0, shotsAgainst: other.shots, onTargetAgainst: 0, passes: m.passes,
      direct: m.direct, completed: m.completed, turnovers: m.turnovers, contactBursts: f.contactBursts, repeatStrikes: f.repeatStrikes,
      outside: f.outside, concentrated: f.concentrated.length, passError: [] as number[], shotError: [] as number[] }
  }) as [TeamRow, TeamRow]
  // A restart kick is the taker's first strike after the restart event. Strike events do not
  // carry `restart` themselves, so it is tracked here.
  let taker: string | undefined
  for (const e of events) {
    if (e.kind === 'restart') { taker = e.player; continue }
    const restartKick = e.kind === 'strike' && e.player === taker
    if (e.kind === 'strike' || e.kind === 'touch') taker = undefined
    if (e.kind !== 'strike' || (e.action !== 'shoot' && e.action !== 'pass')) continue
    const d = departure(frames, events, e)
    if (e.action === 'shoot') {
      // On target: the line the ball leaves on crosses the goal line it is heading for between the posts.
      if (d && Math.abs(cos(d.direction)) > 1e-6) {
        const goalX = Math.sign(cos(d.direction)) * pitch.length / 2
        const y = d.from.y + (goalX - d.from.x) * Math.tan(d.direction)
        if (Math.abs(y) < pitch.goalWidth / 2 - RADIUS) { teams[e.team].onTarget++; teams[1 - e.team].onTargetAgainst++ }
      }
      if (d?.aim) teams[e.team].shotError.push(round(wrap(d.direction - angle(e.position, d.aim))))
    } else if (d?.aim && !restartKick) teams[e.team].passError.push(round(wrap(d.direction - angle(e.position, d.aim))))
  }
  const used = process.cpuUsage(started)
  return { key, seed, labels: r.labels, score: r.score, seconds: r.seconds, decisions: frames.length * frames[0].players.length,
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
  try { for (const line of readFileSync(v.rows!, 'utf8').split('\n')) if (line) done.add(JSON.parse(line).key) } catch {}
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
  for (const file of v.rows!.split(',')) for (const line of readFileSync(file, 'utf8').split('\n')) if (line) { const r: GameRow = JSON.parse(line); rows.set(r.key, r) }
  const names = [...new Set([...rows.keys()].map(k => k.split(':')[0]))]
  const quantile = (xs: number[], q: number) => xs.length ? round([...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))]) : null
  const spread = (xs: number[]) => ({ n: xs.length, median: quantile(xs.map(Math.abs), .5), p90: quantile(xs.map(Math.abs), .9), p95: quantile(xs.map(Math.abs), .95) })
  const out: Record<string, unknown> = { env, label: v.label, seconds: [...rows.values()][0].seconds, games: rows.size,
    simulatedMinutes: round([...rows.values()].reduce((n, r) => n + r.seconds, 0) / 60), decisions: [...rows.values()].reduce((n, r) => n + r.decisions, 0),
    cpuSeconds: round([...rows.values()].reduce((n, r) => n + r.ms, 0) / 1000), opponents: {} }
  for (const name of names) {
    const list = [...new Set([...rows.keys()].filter(k => k.startsWith(name + ':')).map(k => Number(k.split(':')[1])))].sort((a, b) => a - b)
    // One row per arm, seed and side: the team under test in that game.
    const view = (seed: number, arm: 'on' | 'off', side: 0 | 1) => {
      const r = rows.get(`${name}:${seed}:${arm}:${side ? 'away' : 'home'}`) ?? (name === 'mirror' && arm === 'off' ? rows.get(`${name}:${seed}:off:home`) : undefined)
      if (!r) throw new Error(`Missing game ${name}:${seed}:${arm}:${side}`)
      return r.teams[side]
    }
    const total = (arm: 'on' | 'off') => {
      const all = list.flatMap(seed => [view(seed, arm, 0), view(seed, arm, 1)])
      return { ...Object.fromEntries(counts.map(c => [c, all.reduce((n, t) => n + t[c], 0)])), outside: round(Math.max(...all.map(t => t.outside))),
        concentrated: all.reduce((n, t) => n + t.concentrated, 0), passAimError: spread(all.flatMap(t => t.passError)), shotAimError: spread(all.flatMap(t => t.shotError)) }
    }
    // Per seed: the mean over sides of (option on minus option off). One seed is one independent unit.
    const diff = Object.fromEntries(counts.map(c => {
      const s = summarize(list.map(seed => ([0, 1] as const).reduce((n, side) => n + (view(seed, 'on', side)[c] - view(seed, 'off', side)[c]) / 2, 0)))
      return [c, { mean: round(s.mean), ci95: s.ci95.map(round), boot95: s.boot95.map(round), gained: s.gained, equal: s.equal, lost: s.lost, verdict: verdict(s) }]
    }))
    const gd = summarize(list.map(seed => ([0, 1] as const).reduce((n, side) => {
      const on = view(seed, 'on', side), off = view(seed, 'off', side)
      return n + (on.goals - on.conceded - off.goals + off.conceded) / 2
    }, 0)));
    (out.opponents as Record<string, unknown>)[name] = { seeds: { first: list[0], last: list.at(-1), count: list.length }, perTeamGames: 2 * list.length,
      on: total('on'), off: total('off'), diffPerTeamGame: { goalDifference: { mean: round(gd.mean), ci95: gd.ci95.map(round), boot95: gd.boot95.map(round), verdict: verdict(gd) }, ...diff } }
  }
  const text = JSON.stringify(out, null, 1) + '\n'
  if (v.out) writeFileSync(v.out, text)
  console.log(text)
} else throw new RangeError('Use play or summarize')
