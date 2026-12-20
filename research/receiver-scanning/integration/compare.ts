import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { TICK_HZ } from '../../../src/types.ts'
import type { Team } from '../../../src/small-match/model.ts'
import { publish } from '../../../simulation-engine/batch.ts'
import { audit } from '../../small-match/evaluation/audit.ts'
import { seconds } from '../../small-match/evaluation/events.ts'
import { deg, wrap } from '../perception.ts'
import { interval } from '../stats.ts'
import { selected } from '../anticipation/frozen.ts'
import type { Mode } from './attention.ts'
import { match } from './match.ts'

const output = 'artifacts/scanning/integration'
const sight = () => ({ samples: 0, missing: 0, stale: 0, turns: 0 })
const sides = [0, 1] as const
const modes = ['body', 'track', 'learned'] as const

function record(seed: number, side: Team, mode: Mode, unfamiliar: boolean) {
  const seen = [sight(), sight()]
  const turning = new Set<string>()
  const replay = match(seed, side, mode, unfamiliar, view => {
    if (view.tick >= seconds * TICK_HZ) return
    const observer = view.self
    const v = seen[observer.team]
    v.samples++
    if (!view.ball) v.missing++
    else if (view.ball.age > 0) v.stale++
    const yaw = Math.abs(wrap((view.gaze ?? observer.facing) - observer.facing))
    if (yaw >= 60 * deg - 1e-8 && !turning.has(observer.id)) {
      v.turns++
      turning.add(observer.id)
    } else if (yaw <= 30 * deg) turning.delete(observer.id)
  })
  const { teams, warnings, errors } = audit(replay)
  assert.deepEqual(errors, [], JSON.stringify({ seed, side, mode, unfamiliar, errors }))
  return { flags: warnings.map(w => w.code), stats: teams.map((t, i) => ({
    openDirect: t.openDirect, openPasses: t.openPasses, direct: t.direct, passes: t.passes,
    turnovers: t.turnovers, shots: t.shots, goals: t.goals, ...seen[i],
  })) }
}

type Counts = ReturnType<typeof record>['stats'][number]
type Pair = Record<Mode, Counts>
type Opening = { seed: number, assignments: Pair[] }

function total(rows: Opening[], key: Mode) {
  const all = rows.flatMap(row => row.assignments.map(side => side[key]))
  const result = { ...all[0] }
  for (const field of Object.keys(result) as (keyof Counts)[]) {
    result[field] = all.reduce((sum, row) => sum + row[field], 0)
  }
  return result
}

function paired(rows: Opening[], a: Mode, b: Mode, field: keyof Counts) {
  // The shared interval helper returns differences multiplied by 100.
  // Our units are events per team-minute, so undo the percentage scaling.
  const d = rows.map(row => row.assignments.reduce((s, x) => s + x[a][field] - x[b][field], 0) / 2)
  const { pp, lower, upper } = interval(d)
  return { mean: pp / 100, lower: lower / 100, upper: upper / 100, more: d.filter(x => x > 0).length,
    fewer: d.filter(x => x < 0).length, same: d.filter(x => x === 0).length }
}

function panel(name: string, first: number, count: number, unfamiliar: boolean) {
  const rows: Opening[] = []
  const warnings: Record<string, number> = {}
  let games = 0
  const start = performance.now()
  function run(seed: number, side: Team, mode: Mode) {
    const { flags, stats } = record(seed, side, mode, unfamiliar)
    games++
    for (const flag of flags) warnings[flag] = (warnings[flag] ?? 0) + 1
    return stats
  }
  for (let i = 0; i < count; i++) {
    const seed = first + i
    const ordinary = run(seed, 0, 'body')
    const assignments = sides.map(side => ({
      body: unfamiliar && side ? run(seed, side, 'body')[side] : ordinary[side],
      track: run(seed, side, 'track')[side], learned: run(seed, side, 'learned')[side],
    }))
    rows.push({ seed, assignments })
    if ((i + 1) % 32 === 0) console.log(name, i + 1, 'seeds', games, 'matches')
  }
  assert.equal(games, count * (unfamiliar ? 6 : 5))
  const raw = JSON.stringify(rows) + '\n'
  const counts = Object.fromEntries(modes.map(key => [key, total(rows, key)]))
  const body = paired(rows, 'learned', 'body', 'openDirect')
  const track = paired(rows, 'learned', 'track', 'openDirect')
  const report = { first, count, unfamiliar, selected, games, warnings, rowsSHA256: hash('sha256', raw),
    counts, learnedVsBody: body, learnedVsTrack: track,
    trackVsBody: paired(rows, 'track', 'body', 'openDirect'),
    turnoversVsBody: paired(rows, 'learned', 'body', 'turnovers'),
    turnoversVsTrack: paired(rows, 'learned', 'track', 'turnovers'),
    positive: body.lower > 0 && track.lower > 0 }
  publish(output + '/' + name + '.rows.json', raw)
  publish(output + '/' + name + '.json', JSON.stringify(report, null, 2) + '\n')
  console.log(name, games, 'matches in', Math.round((performance.now() - start) / 100) / 10, 'seconds')
}

mkdirSync(output, { recursive: true })
switch (process.argv[2]) {
  case 'pilot': panel('pilot', 56_300_000, 8, false); break
  case 'ordinary': panel('ordinary', 56_310_000, 256, false); break
  case 'unfamiliar': panel('unfamiliar', 56_320_000, 256, true); break
  default: throw new Error('Use pilot, ordinary or unfamiliar.')
}
