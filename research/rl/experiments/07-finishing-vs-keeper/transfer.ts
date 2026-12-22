// Transfer check: the frozen drill forward in whole 3v3 minutes, where it
// never trained. A small pitch, a 4 m goal and no goalkeeper. The learned
// correction is active only while a player's own hand-written plan is a shot
// at goal. Every player on both teams has the same leg (limited or not).
// Research only. Usage:
//   node transfer.ts --weights weights/final-legal.json --limit 1 --count 100 --offset 100000 --out transfer.json
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { TICK_HZ } from '../../../../src/types.ts'
import { stream, substeps } from '../../../../src/small-match/engine.ts'
import { field, type Brain, type MatchEvent, type MatchFrame, type FrameImpact } from '../../../../src/small-match/model.ts'
import { makeBrain } from '../../../../src/small-match/player.ts'
import { support } from '../../../../src/small-match/team.ts'
import { audit } from '../../../small-match/evaluation/index.ts'
import { collector } from '../../core/metrics.ts'
import { seeds } from '../../core/seeds.ts'
import { summarize, verdict } from '../../core/stats.ts'
import { budget, legs, type Swing } from './drill.ts'
import { learned, type Policy } from './forward.ts'

function minute(seed: number, policies: [Policy | undefined, Policy | undefined], limit: boolean) {
  const own = new Map<string, Swing>()
  const brain = (team: 0 | 1): Brain => () => {
    const policy = policies[team]
    if (!policy) return makeBrain(support)()
    const sign = team === 0 ? 1 : -1
    return learned(see => makeBrain(support, { record: belief => see(belief) })(), {
      policy, pitch: field, sign, stride: id => own.get(id)?.phase,
      active: (belief, base) => base.aim?.x === sign * field.length / 2 && !belief.restart && !!belief.ball,
    })
  }
  const log: Swing[][] = [], metrics = collector(field)
  const frames: MatchFrame[] = [], events: MatchEvent[] = []
  let frameHits: FrameImpact[] | undefined
  const strikes = [0, 0], inside = [0, 0], shots = [0, 0]
  let index: Map<string, number> | undefined
  for (const s of stream({ seed, seconds: 60, brains: [brain(0), brain(1)], motor: legs(limit, log, own) })) {
    index ??= new Map(s.frame.players.map((p, i) => [p.id, i]))
    metrics.frame(s.frame)
    metrics.events(s.events)
    frames.push(s.frame)
    events.push(...s.events)
    if (s.frameHits) (frameHits ??= []).push(...s.frameHits)
    for (const e of s.events) {
      if (e.kind !== 'strike') continue
      const swing = log[Math.floor(e.time * TICK_HZ * substeps + 1e-7) % 32]?.[index.get(e.player!)!]
      if (!swing) continue
      const boot = Math.min(12, swing.out)
      strikes[e.team]++
      if (boot - swing.forward <= budget + 1e-9) inside[e.team]++
      if (boot >= 6) shots[e.team]++
    }
  }
  const report = audit({ seed, frames, events, frameHits })
  const { flags } = metrics.result()
  return { score: frames.at(-1)!.score, strikes, inside, shots, flags,
    errors: report.errors.reduce((n, e) => n + e.count, 0), warnings: report.warnings.reduce((n, e) => n + e.count, 0) }
}

const { values: v } = parseArgs({ options: { weights: { type: 'string' }, limit: { type: 'string', default: '1' },
  count: { type: 'string', default: '100' }, offset: { type: 'string', default: '100000' }, split: { type: 'string', default: 'final' },
  out: { type: 'string' } } })
if (!v.weights || !v.out) throw new Error('Usage: transfer.ts --weights FILE --out FILE [--limit 1] [--count 100] [--offset 100000]')
const policy: Policy = { net: JSON.parse(readFileSync(v.weights, 'utf8')).net }
const limit = v.limit === '1'
const list = seeds('07-finishing-vs-keeper', v.split as 'final', Number(v.count), Number(v.offset))
// Resumable: progress is kept beside the output every 25 openings and picked up by the same command.
const partial = v.out + '.partial'
const key = [v.weights, limit, list[0], list.length].join(' ')
const saved = existsSync(partial) ? JSON.parse(readFileSync(partial, 'utf8')) : undefined
const state: { key: string, gd: number[], goals: number[], cpu: number, total: Record<'learned' | 'ordinary', Record<string, number>> } =
  saved?.key === key ? saved : { key, gd: [], goals: [], cpu: 0, total: {
    learned: { goals: 0, conceded: 0, shots: 0, strikes: 0, inside: 0, bursts: 0, repeats: 0, outside: 0, errors: 0, warnings: 0 },
    ordinary: { goals: 0, conceded: 0, shots: 0, strikes: 0, inside: 0, bursts: 0, repeats: 0, outside: 0, errors: 0, warnings: 0 } } }
const { gd, goals, total } = state
let mark = process.cpuUsage()
const keep = () => {
  const used = process.cpuUsage(mark)
  mark = process.cpuUsage()
  state.cpu += (used.user + used.system) / 1e6
  writeFileSync(partial + '.tmp', JSON.stringify(state))
  renameSync(partial + '.tmp', partial)
}
for (const seed of list.slice(gd.length)) {
  const base = minute(seed, [undefined, undefined], limit)
  const home = minute(seed, [policy, undefined], limit), away = minute(seed, [undefined, policy], limit)
  // The learned side from both ends of the same opening, against the same opening played by two ordinary sides.
  gd.push((home.score[0] - home.score[1] + away.score[1] - away.score[0]) / 2)
  goals.push((home.score[0] - base.score[0] + away.score[1] - base.score[1]) / 2)
  for (const [game, side] of [[home, 0], [away, 1]] as const) {
    const t = total.learned
    t.goals += game.score[side]; t.conceded += game.score[1 - side]; t.shots += game.shots[side]; t.strikes += game.strikes[side]
    t.inside += game.inside[side]; t.bursts += game.flags[side].contactBursts; t.repeats += game.flags[side].repeatStrikes
    t.outside = Math.max(t.outside, game.flags[side].outside); t.errors += game.errors; t.warnings += game.warnings
  }
  for (const side of [0, 1] as const) {
    const t = total.ordinary
    t.goals += base.score[side]; t.conceded += base.score[1 - side]; t.shots += base.shots[side]; t.strikes += base.strikes[side]
    t.inside += base.inside[side]; t.bursts += base.flags[side].contactBursts; t.repeats += base.flags[side].repeatStrikes
    t.outside = Math.max(t.outside, base.flags[side].outside); t.errors += base.errors; t.warnings += base.warnings
  }
  if (gd.length % 25 === 0) keep()
}
keep()
const pack = (d: number[]) => { const s = summarize(d); return { ...s, verdict: verdict(s) } }
const result = { env: '3v3', seconds: 60, limit, weights: v.weights, seeds: [list[0], list.at(-1)], openings: list.length, games: 3 * list.length,
  note: 'Per opening: the learned side from both ends, minus two ordinary sides on the same opening. Audit errors and warnings are per game.',
  goalDifference: pack(gd), goalsFor: pack(goals), totals: total, cpuSeconds: +state.cpu.toFixed(1) }
writeFileSync(v.out, JSON.stringify(result, null, 1) + '\n')
rmSync(partial)
console.log(JSON.stringify(result))
