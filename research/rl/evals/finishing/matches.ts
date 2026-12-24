// Finishing eval, 11v11 part: the candidate team with a finishing change against the game's
// possession side, and the same team without it, on the same openings from both sides, in full
// matches. Shots on target need the ball's path, so the match is streamed here and only a few
// frames are kept at a time. Research only.
//
// The candidate team is the game's intensity plan (the reference away side) and the opponent the
// game's possession plan, both hand-written apart from the change under test. The finisher is
// built by the game's own learned runtime (src/learned), from the same JSON a page would send.
//
// From the repository root, one process per shard, at most two at a time:
//   node --no-warnings research/rl/evals/finishing/matches.ts play --first 1130200000 --count 48 \
//     --arms hand,finisher --shard 0/2 --rows artifacts/rl-evals/evals-finishing/eleven/rows-0.jsonl
//   node --no-warnings research/rl/evals/finishing/matches.ts summarize --rows <a>,<b> --out <file.json>
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { RADIUS } from '../../../../src/physics/types.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { atan2, cos, sin } from '../../../../src/small-match/angles.ts'
import type { Intent, MatchEvent, Point } from '../../../../src/small-match/model.ts'
import { match, type Fixture } from '../../../../src/eleven/match.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import type { Tune } from '../../../../src/eleven/decisions.ts'
import { fixture } from '../../core/arena.ts'
import { collector } from '../../core/metrics.ts'
import { summarize, verdict } from '../../core/stats.ts'
import type { TeamSpec } from '../../core/spec.ts'
import { finishingOptions, type ArmName } from './runtime.ts'

const round = (x: number, d = 4) => +x.toFixed(d)
const wrap = (a: number) => atan2(sin(a), cos(a))
const post = regulation.goalWidth / 2

export const candidateSpec: TeamSpec = { label: 'Intensity', plan: 'intensity' }
export const opponentSpec: TeamSpec = { label: 'Possession', plan: 'possession' }

type Team = { goals: number, conceded: number, shots: number, onTarget: number, measured: number, aimError: number[], shotsAgainst: number,
  passes: number, direct: number, turnovers: number, possession: number, contactBursts: number, repeatStrikes: number, outside: number, concentrated: number }
export type GameRow = { key: string, seed: number, arm: ArmName, side: 0 | 1, score: [number, number], seconds: number, cpu: number,
  candidate: Team, opponent: Team, goals: { time: number, team: 0 | 1 }[], shots: { time: number, team: 0 | 1, player: string, onTarget?: 0 | 1 }[] }

// Play one match. `side` is where the candidate team stands: 0 at home, 1 away.
export function game(seed: number, arm: ArmName, side: 0 | 1, seconds?: number): Omit<GameRow, 'key' | 'cpu'> {
  const game: Fixture = side ? fixture(opponentSpec, candidateSpec, seed) : fixture(candidateSpec, opponentSpec, seed)
  const tune: [Tune | undefined, Tune | undefined] = [undefined, undefined]
  const options = finishingOptions(arm)
  if (options) tune[side] = options
  const metrics = collector(regulation)
  // A few frames at a time: enough for the two frames after a strike.
  const window = new Map<number, { ball: Point, intents: Intent[], ids: string[] }>()
  const recent: MatchEvent[] = []
  const pending: MatchEvent[] = []
  const shots: GameRow['shots'] = [], goals: GameRow['goals'] = []
  const onTarget = [0, 0], measured = [0, 0], aimError: number[][] = [[], []]
  let score: [number, number] = [0, 0], last = 0
  const settle = (tick: number) => {
    for (let k = pending.length - 1; k >= 0; k--) {
      const e = pending[k], i = Math.floor(e.time * TICK_HZ + 1e-9)
      if (tick < i + 2) continue
      pending.splice(k, 1)
      const f = window.get(i), a = window.get(i + 1)?.ball, c = window.get(i + 2)?.ball
      const shot = shots.find(s => s.time === round(e.time, 3) && s.player === e.player)!
      if (!f || !a || !c || Math.hypot(c.x - a.x, c.y - a.y) < .05) continue
      const until = (i + 2) / TICK_HZ + 1e-9
      if (recent.some(o => o !== e && (o.kind === 'touch' || o.kind === 'strike') && o.time > e.time - 1e-9 && o.time <= until)) continue
      const direction = atan2(c.y - a.y, c.x - a.x)
      if (Math.abs(cos(direction)) < 1e-6) continue
      const goalX = Math.sign(cos(direction)) * regulation.length / 2
      const y = a.y + (goalX - a.x) * Math.tan(direction)
      const on = Math.abs(y) < post - RADIUS ? 1 : 0
      measured[e.team]++
      onTarget[e.team] += on
      shot.onTarget = on as 0 | 1
      const aim = f.intents[f.ids.indexOf(e.player!)]?.aim
      if (aim) aimError[e.team].push(round(wrap(direction - atan2(aim.y - e.position.y, aim.x - e.position.x)), 4))
    }
  }
  const started = process.cpuUsage()
  for (const s of match(game, { seconds, tune: tune[0] || tune[1] ? tune : undefined })) {
    metrics.frame(s.frame, s.period === 1 ? game.homeDirection : game.homeDirection === 1 ? -1 : 1)
    metrics.events(s.events)
    score = s.frame.score
    last = s.frame.tick
    window.set(s.frame.tick, { ball: { x: s.frame.ball.x, y: s.frame.ball.y }, intents: s.frame.intents, ids: s.frame.players.map(p => p.id) })
    window.delete(s.frame.tick - 6)
    for (const e of s.events) {
      recent.push(e)
      if (e.kind === 'goal') goals.push({ time: round(e.time, 2), team: e.team })
      if (e.kind === 'strike' && e.action === 'shoot') {
        shots.push({ time: round(e.time, 3), team: e.team, player: e.player! })
        pending.push(e)
      }
    }
    while (recent.length && recent[0].time < s.frame.tick / TICK_HZ - 1) recent.shift()
    settle(s.frame.tick)
  }
  const used = process.cpuUsage(started)
  const result = metrics.result()
  const team = (t: 0 | 1): Team => ({ goals: score[t], conceded: score[1 - t], shots: result.metrics[t].shots, onTarget: onTarget[t], measured: measured[t],
    aimError: aimError[t], shotsAgainst: result.metrics[1 - t].shots, passes: result.metrics[t].passes, direct: result.metrics[t].direct,
    turnovers: result.metrics[t].turnovers, possession: round(result.metrics[t].possession), contactBursts: result.flags[t].contactBursts,
    repeatStrikes: result.flags[t].repeatStrikes, outside: round(result.flags[t].outside, 3), concentrated: result.flags[t].concentrated.length })
  return { seed, arm, side, score, seconds: round(last / TICK_HZ, 2), candidate: team(side), opponent: team(side ? 0 : 1),
    goals: goals.map(g => ({ ...g, team: (g.team === side ? 0 : 1) as 0 | 1 })), shots: shots.map(s => ({ ...s, team: (s.team === side ? 0 : 1) as 0 | 1 })),
    cpu: round((used.user + used.system) / 1e6, 1) } as Omit<GameRow, 'key' | 'cpu'>
}

const [command, ...rest] = process.argv.slice(2)
if (import.meta.main) {
  const { values: v } = parseArgs({ args: rest, options: {
    first: { type: 'string' }, count: { type: 'string', default: '24' }, arms: { type: 'string', default: 'hand,finisher' },
    seconds: { type: 'string' }, shard: { type: 'string', default: '0/1' }, rows: { type: 'string' }, out: { type: 'string' },
    from: { type: 'string', default: '0' } } })
  if (command === 'play') {
    const first = Number(v.first), count = Number(v.count), from = Number(v.from)
    if (!(first >= 1_130_000_000 && first + count - 1 <= 1_139_999_999)) throw new RangeError('Seeds must come from the 1,130,000,000 sub-block')
    const [shard, of] = v.shard!.split('/').map(Number)
    const done = new Set<string>()
    if (existsSync(v.rows!)) for (const line of readFileSync(v.rows!, 'utf8').split('\n')) if (line) done.add(JSON.parse(line).key)
    const arms = v.arms!.split(',') as ArmName[]
    let job = 0
    // Openings in order; each arm's two sides are separate jobs, dealt to shards in turn.
    for (let i = from; i < count; i++) for (const arm of arms) for (const side of [0, 1] as const) {
      if (job++ % of !== shard) continue
      const seed = first + i, key = `${seed}:${arm}:${side}`
      if (done.has(key)) continue
      const r = game(seed, arm, side, v.seconds ? Number(v.seconds) : undefined)
      appendFileSync(v.rows!, JSON.stringify({ key, ...r }) + '\n')
      console.error(key, r.score.join('-'), r.cpu + ' s')
    }
  } else if (command === 'summarize') {
    const rows = new Map<string, GameRow>()
    for (const file of v.rows!.split(',')) for (const line of readFileSync(file, 'utf8').split('\n')) if (line) { const r: GameRow = JSON.parse(line); rows.set(r.key, r) }
    const all = [...rows.values()]
    const minutes = all[0]?.seconds ? all[0].seconds / 60 : 90
    const per90 = 90 / minutes
    const out: Record<string, unknown> = { env: '11v11', candidate: candidateSpec, opponent: opponentSpec, games: all.length,
      simulatedMinutes: round(all.reduce((n, r) => n + r.seconds, 0) / 60, 1), cpuSeconds: round(all.reduce((n, r) => n + r.cpu, 0), 1),
      note: 'Per opening: the mean over the two sides of (candidate team with the change minus the same team without it). One opening is one unit. Rates are per 90 minutes.',
      arms: {} }
    const pack = (d: number[]) => { const s = summarize(d); return { n: s.n, mean: round(s.mean), ci95: s.ci95.map(x => round(x)), boot95: s.boot95.map(x => round(x)),
      gained: s.gained, equal: s.equal, lost: s.lost, signP: +s.signP.toPrecision(3), verdict: verdict(s) } }
    const arms = [...new Set(all.map(r => r.arm))].filter(a => a !== 'hand')
    for (const arm of arms) {
      const seeds = [...new Set(all.map(r => r.seed))].filter(s => [0, 1].every(side => rows.has(`${s}:${arm}:${side}`) && rows.has(`${s}:hand:${side}`))).sort((a, b) => a - b)
      if (!seeds.length) continue
      const get = (s: number, a: ArmName, side: number) => rows.get(`${s}:${a}:${side}`)!.candidate
      const diff = (f: (t: Team) => number) => pack(seeds.map(s => ([0, 1].reduce((n, side) => n + (f(get(s, arm, side)) - f(get(s, 'hand', side))) / 2, 0)) * per90))
      const pooled = (a: ArmName) => {
        const teams = seeds.flatMap(s => [get(s, a, 0), get(s, a, 1)])
        const sum = (f: (t: Team) => number) => teams.reduce((n, t) => n + f(t), 0)
        const errors = teams.flatMap(t => t.aimError.map(Math.abs)).sort((x, y) => x - y)
        return { teamGames: teams.length, goals: sum(t => t.goals), conceded: sum(t => t.conceded), shots: sum(t => t.shots), onTarget: sum(t => t.onTarget),
          measured: sum(t => t.measured), shotsAgainst: sum(t => t.shotsAgainst), goalsPerShot: round(sum(t => t.goals) / Math.max(1, sum(t => t.shots))),
          goalsPer90: round(sum(t => t.goals) / teams.length * per90, 3), onTargetShare: round(sum(t => t.onTarget) / Math.max(1, sum(t => t.measured))),
          shotAimErrorMedian: errors.length ? errors[errors.length >> 1] : null,
          passes: sum(t => t.passes), direct: sum(t => t.direct), contactBursts: sum(t => t.contactBursts), repeatStrikes: sum(t => t.repeatStrikes),
          outside: Math.max(...teams.map(t => t.outside)), concentrated: sum(t => t.concentrated) }
      }
      // Goals per shot: the pooled ratio, with a bootstrap over openings (both arms resampled together).
      const ratio = (a: ArmName, list: number[]) => {
        let g = 0, sh = 0
        for (const s of list) for (const side of [0, 1]) { g += get(s, a, side).goals; sh += get(s, a, side).shots }
        return g / Math.max(1, sh)
      }
      let state = 1
      const next = () => (state = (state * 48271) % 2147483647) / 2147483647
      const boots = Array.from({ length: 2000 }, () => { const pick = seeds.map(() => seeds[Math.floor(next() * seeds.length)]); return ratio(arm, pick) - ratio('hand', pick) }).sort((x, y) => x - y)
      ;(out.arms as Record<string, unknown>)[arm] = {
        openings: seeds.length, seeds: [seeds[0], seeds.at(-1)],
        goalsPer90: diff(t => t.goals), goalDifferencePer90: diff(t => t.goals - t.conceded), shotsPer90: diff(t => t.shots),
        onTargetPer90: diff(t => t.onTarget), shotsAgainstPer90: diff(t => t.shotsAgainst), concededPer90: diff(t => t.conceded),
        goalsPerShot: { hand: round(ratio('hand', seeds)), arm: round(ratio(arm, seeds)), diff: round(ratio(arm, seeds) - ratio('hand', seeds)),
          boot95: [round(boots[50]), round(boots[1949])] },
        candidate: pooled(arm), baseline: pooled('hand'),
      }
    }
    // Do 07 and 09 stack in matches? placeContact + finisher against the finisher alone, on the same openings.
    const versus = (a: ArmName, b: ArmName) => {
      const seeds = [...new Set(all.map(r => r.seed))].filter(s => [0, 1].every(side => rows.has(`${s}:${a}:${side}`) && rows.has(`${s}:${b}:${side}`))).sort((x, y) => x - y)
      if (!seeds.length) return
      const get = (s: number, arm: ArmName, side: number) => rows.get(`${s}:${arm}:${side}`)!.candidate
      const diff = (f: (t: Team) => number) => pack(seeds.map(s => [0, 1].reduce((n, side) => n + (f(get(s, a, side)) - f(get(s, b, side))) / 2, 0) * per90))
      return { openings: seeds.length, goalsPer90: diff(t => t.goals), goalDifferencePer90: diff(t => t.goals - t.conceded), shotsPer90: diff(t => t.shots), onTargetPer90: diff(t => t.onTarget) }
    }
    const stack = versus('place+finisher', 'finisher')
    if (stack) out.stack = { 'place+finisher - finisher': stack }
    const text = JSON.stringify(out, null, 1) + '\n'
    if (v.out) writeFileSync(v.out, text)
    console.log(text)
  } else throw new RangeError('Use play or summarize')
}
