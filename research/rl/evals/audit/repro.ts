// Re-run committed final games from the frozen specs and compare them with
// what each experiment logged. These replay the experiments' own final
// seeds as a check; nothing here is a new result.
// - 01 logs every final game: a sample is replayed one by one.
// - 02, 03, 05, 06 log panel totals: one whole held-out panel is replayed
//   and its totals and flags must match to the last digit.
// - 08 logs head-to-head totals: the whole head-to-head is replayed.
// Research only. Run from the repository root:
//   node research/rl/evals/audit/repro.ts [--only 02,03] [--sample01 6] [--out file]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { play11 } from '../../core/arena.ts'
import { paired } from '../../core/paired.ts'
import { panel3 } from '../../core/plans.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'

const { values: v } = parseArgs({ options: { only: { type: 'string' }, sample01: { type: 'string', default: '6' }, out: { type: 'string' } } })
const X = 'research/rl/experiments/'
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const range = (first: number, count: number) => Array.from({ length: count }, (_, i) => first + i)
const round4 = (x: number) => Math.round(x * 1e4) / 1e4
const want = (id: string) => !v.only || v.only.split(',').includes(id)
const compact = panel3.heldOut[0]

type Row = { id: string, what: string, file: string, seeds: [number, number], games: number, reproduced: number, identical: boolean,
  unit: 'games' | 'panel totals', mismatches: string[] }
const rows: Row[] = []
function report(row: Row) {
  rows.push(row)
  console.error(`${row.id} ${row.what}: ${row.reproduced}/${row.games} ${row.unit === 'games' ? 'games' : 'games (by panel totals)'}` +
    `${row.mismatches.length ? ' MISMATCH ' + row.mismatches.slice(0, 5).join('; ') : ''}`)
}
function diff(label: string, a: unknown, b: unknown, out: string[]) {
  if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${label}: logged ${JSON.stringify(a)} rerun ${JSON.stringify(b)}`)
}

// A paired panel logged by `cli.ts paired`: replay that panel alone.
async function panel(id: string, file: string, candidate: string, baseline: string, opponent: TeamSpec, perGame = false) {
  const logged = json(file), seeds = range(logged.seeds.first, logged.seeds.count)
  const p = logged.panels.find((x: { opponent: string }) => x.opponent === opponent.label)
  const r = await paired({ env: '3v3', candidate: readSpec(candidate), baseline: readSpec(baseline), opponents: [opponent], seeds,
    seconds: 60, workers: 1, cache: false })
  const mine = r.panels[0], mismatches: string[] = []
  if (perGame) {
    // 05 stored per-game means over each arm's games, rounded to 4 decimals.
    const n = mine.games / 2
    for (const arm of ['candidate', 'baseline'] as const) for (const [k, x] of Object.entries(p[arm + 'PerGame'] as Record<string, number>)) {
      const total = (mine[arm] as Record<string, number>)[k], value = ['possession', 'territory'].includes(k) ? total : total / n
      if (round4(value) !== x) mismatches.push(`${arm}.${k}: logged ${x} rerun ${round4(value)}`)
    }
  } else {
    diff('candidate', p.candidate, mine.candidate, mismatches)
    diff('baseline', p.baseline, mine.baseline, mismatches)
  }
  diff('flags', p.flags, mine.flags, mismatches)
  report({ id, what: `final panel against ${opponent.label}`, file, seeds: [seeds[0], seeds.at(-1)!], games: mine.games,
    reproduced: mismatches.length ? 0 : mine.games, identical: !mismatches.length, unit: 'panel totals', mismatches })
}

if (want('01')) {
  // Every 01 final game is logged with its score, shots and coach changes.
  const file = X + '01-coach-plan-es/results/final.json', logged = json(file)
  const specs: Record<string, TeamSpec> = { candidate: readSpec(X + '01-coach-plan-es/specs/final.json'),
    baseline: readSpec(X + '01-coach-plan-es/specs/baseline.json') }
  const opponents: Record<string, TeamSpec> = { 'Pressing side': readSpec(X + '01-coach-plan-es/specs/intensity.json'),
    'Low block': readSpec(X + '01-coach-plan-es/specs/low-block.json') }
  const games = logged.registered.panels.flatMap((p: { opponent: string, games: object[] }) => p.games.map(g => ({ ...g, opponent: p.opponent })))
  const n = Number(v.sample01), step = Math.floor(games.length / n), mismatches: string[] = []
  let reproduced = 0
  const picked = Array.from({ length: n }, (_, i) => games[i * step + (i % step)])
  for (const g of picked) {
    const us = specs[g.arm], them = opponents[g.opponent]
    const r = await play11(g.side ? them : us, g.side ? us : them, g.seed, { seconds: logged.seconds })
    const mine = { score: [r.score[g.side], r.score[1 - g.side]], shots: [r.metrics[g.side].shots, r.metrics[1 - g.side].shots], coach: r.coach }
    const ok = JSON.stringify(mine) === JSON.stringify({ score: g.score, shots: g.shots, coach: g.coach })
    if (ok) reproduced++
    else mismatches.push(`${g.opponent} ${g.seed} side ${g.side} ${g.arm}: logged ${JSON.stringify([g.score, g.shots, g.coach])} rerun ${JSON.stringify(mine)}`)
    console.error(`01 ${g.opponent} ${g.seed} side ${g.side} ${g.arm}: ${ok ? 'identical' : 'DIFFERENT'}`)
  }
  report({ id: '01', what: 'sampled final games (score, shots, coach changes)', file,
    seeds: [Math.min(...picked.map(g => g.seed)), Math.max(...picked.map(g => g.seed))], games: n, reproduced,
    identical: reproduced === n, unit: 'games', mismatches })
}
if (want('02')) await panel('02', X + '02-pass-choice-value/logs/final.json', X + '02-pass-choice-value/specs/final.json',
  X + '02-pass-choice-value/specs/baseline.json', compact)
if (want('03')) await panel('03', X + '03-release-timing-ppo/evidence/final.json', X + '03-release-timing-ppo/specs/final.json',
  X + '03-release-timing-ppo/specs/baseline.json', compact)
if (want('05')) await panel('05', X + '05-offball-mappo/evidence/final-vs-baseline.json', X + '05-offball-mappo/specs/final.json',
  X + '05-offball-mappo/specs/baseline.json', compact, true)
if (want('06')) await panel('06', X + '06-learned-gaze/results/final-3v3.json', X + '06-learned-gaze/specs/final.json',
  X + '06-learned-gaze/specs/baseline.json', compact)
if (want('08')) {
  const file = X + '08-selfplay-league/evidence/final.head.json', logged = json(file), seeds = range(logged.seeds.first, logged.seeds.count)
  const r = await paired({ env: '3v3', candidate: readSpec(X + '08-selfplay-league/specs/final.json'),
    baseline: readSpec(X + '08-selfplay-league/specs/baseline.json'), opponents: [], headToHead: true, seeds, seconds: 60, workers: 1, cache: false })
  const mismatches: string[] = [], h = r.headToHead!, l = logged.headToHead
  diff('record', [l.wins, l.draws, l.losses], [h.wins, h.draws, h.losses], mismatches)
  diff('candidate', l.candidate, h.candidate, mismatches)
  diff('flags', l.flags, h.flags, mismatches)
  report({ id: '08', what: 'final head-to-head against the hand-written team', file, seeds: [seeds[0], seeds.at(-1)!], games: h.games,
    reproduced: mismatches.length ? 0 : h.games, identical: !mismatches.length, unit: 'panel totals', mismatches })
}

const out = { node: process.version, note: 'Replays of each experiment\'s own final seeds, as a check.', rows }
const text = JSON.stringify(out, null, 1)
if (v.out) { mkdirSync(dirname(v.out), { recursive: true }); writeFileSync(v.out, text + '\n'); console.error('wrote ' + v.out) }
else console.log(text)
