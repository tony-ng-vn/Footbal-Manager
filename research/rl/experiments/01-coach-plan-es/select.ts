// Choose the checkpoint to freeze, from the ladder's own matches.
//
// The ladder already plays every checkpoint against the frozen pressing side
// on the selection openings from both ends. This script asks for the same
// matches again (answered from the cache) and ranks the checkpoints by the
// registered training fitness: shot difference + 2 x goal difference per
// fifteen-minute opening. The held-out low block is never involved.
//
//   node research/rl/experiments/01-coach-plan-es/select.ts [--write specs/final.json] [--label "Evolved plan"]
import { parseArgs } from 'node:util'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Job } from '../../core/jobs.ts'
import { Pool } from '../../core/pool.ts'
import { seeds as owned } from '../../core/seeds.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'
import { summarize } from '../../core/stats.ts'

const { values: v } = parseArgs({ options: { write: { type: 'string' }, label: { type: 'string', default: 'Evolved plan' },
  config: { type: 'string' } } })
const here = dirname(fileURLToPath(import.meta.url))
const path = v.config ? resolve(v.config) : resolve(here, 'ladder.config.json')
const config = JSON.parse(readFileSync(path, 'utf8'))
type Entry = { id: string, label: string, kind: string, step: number, spec: string, loaded: TeamSpec }
const entries: Entry[] = config.entries.map((e: Entry) => ({ ...e, loaded: readSpec(e.spec, dirname(path)) }))
const opponent = entries.find(e => e.kind === 'opponent')!
const seeds = owned(config.seeds.experiment, config.seeds.split, config.seeds.count, config.seeds.offset)
const teams = entries.filter(e => e.kind !== 'opponent')

// The same job shape as core/ladder.ts, so these are cache hits after the ladder has run.
const jobs: Job[] = [], index: { team: number, seed: number, side: 0 | 1 }[] = []
teams.forEach((team, t) => {
  for (const seed of seeds) for (const side of [0, 1] as const) {
    jobs.push({ env: config.env, seed, seconds: config.seconds, halfSeconds: config.halfSeconds,
      home: side ? opponent.loaded : team.loaded, away: side ? team.loaded : opponent.loaded })
    index.push({ team: t, seed, side })
  }
})
const pool = new Pool()
const results = await (async () => { try { return await pool.run(jobs, { cache: true }) } finally { pool.close() } })()

const rows = teams.map(team => ({ id: team.id, step: team.step, spec: team.spec, games: 0, shots: 0, against: 0, goals: 0, conceded: 0,
  territory: 0, perSeed: new Map<number, number>() }))
results.forEach((r, i) => {
  const { team, seed, side } = index[i], row = rows[team], mine = r.metrics[side], theirs = r.metrics[1 - side]
  row.games++; row.shots += mine.shots; row.against += theirs.shots; row.goals += mine.goals; row.conceded += theirs.goals
  row.territory += mine.territory
  const fitness = mine.shots - theirs.shots + 2 * (r.score[side] - r.score[1 - side])
  row.perSeed.set(seed, (row.perSeed.get(seed) ?? 0) + fitness / 2)
})
const reference = rows.find(r => teams.find(t => t.id === r.id)!.kind === 'baseline')!
const table = rows.map(r => {
  const fitness = [...r.perSeed.values()]
  const paired = summarize(seeds.map(s => r.perSeed.get(s)! - reference.perSeed.get(s)!))
  return { id: r.id, step: r.step, spec: r.spec, games: r.games, fitness: fitness.reduce((a, b) => a + b, 0) / fitness.length,
    shots: r.shots / r.games, shotsAgainst: r.against / r.games, goals: r.goals, conceded: r.conceded, territory: r.territory / r.games,
    versusReference: { mean: paired.mean, ci95: paired.ci95, gained: paired.gained, equal: paired.equal, lost: paired.lost } }
})
for (const r of table) console.log(`${r.id.padEnd(12)} step ${String(r.step).padStart(2)} fitness ${r.fitness.toFixed(3).padStart(7)} shots ${r.shots.toFixed(2)} against ${r.shotsAgainst.toFixed(2)} goals ${r.goals}-${r.conceded} territory ${r.territory.toFixed(3)} vs reference ${r.versusReference.mean.toFixed(2)} [${r.versusReference.ci95.map(x => x.toFixed(2))}] ${r.versusReference.gained}/${r.versusReference.equal}/${r.versusReference.lost}`)
// Highest fitness wins. Ties go to the later checkpoint.
const candidates = table.filter(r => r.id !== reference.id)
const best = candidates.reduce((a, b) => b.fitness >= a.fitness ? b : a)
console.log('selected ' + best.id)
const out = { seeds: { first: seeds[0], last: seeds[seeds.length - 1], count: seeds.length }, seconds: config.seconds, opponent: opponent.id,
  measure: 'shotDiff + 2 x goalDiff per fifteen-minute opening, both ends', selected: best.id, table }
writeFileSync(resolve(here, 'results/selection.json'), JSON.stringify(out, null, 1) + '\n')
if (v.write) {
  const spec = { ...readSpec(best.spec, dirname(path)), label: v.label }
  writeFileSync(resolve(here, v.write), JSON.stringify(spec, null, 1) + '\n')
  console.log('wrote ' + v.write)
}
