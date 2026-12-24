// Does the game's own 11v11 path (src/eleven/recording.ts `record` with the worker's learned options,
// via the parity helper) reproduce the eval's matches? The game always puts the possession side at
// home and the intensity side away, so this applies to the eval's side-1 rows (candidate away).
// Compares goal times, shots and the score. Research only.
//   node --no-warnings research/rl/evals/finishing/eleven-game.ts --rows <a>,<b> --seeds 1130200017,1130200011 --arms hand,finisher
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { gamePath } from '../parity/paths.ts'
import { readPreset } from '../parity/presets.ts'

const { values: v } = parseArgs({ options: { rows: { type: 'string' }, seeds: { type: 'string' }, arms: { type: 'string', default: 'hand,finisher' } } })
const rows = new Map<string, any>()
for (const f of v.rows!.split(',')) for (const l of readFileSync(f, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); rows.set(r.key, r) }
const preset: Record<string, string | undefined> = { hand: undefined, finisher: 'finisher-unlimited', 'finisher-legal': 'finisher', place: 'place-contact' }
const r2 = (t: number) => Math.round(t * 100) / 100
for (const seed of v.seeds!.split(',').map(Number)) for (const arm of v.arms!.split(',')) {
  const row = rows.get(`${seed}:${arm}:1`)
  const name = preset[arm]
  const played = await gamePath('11v11', [undefined, name ? readPreset('11v11', name) : undefined], seed, 5400)
  const goals = played.events.filter(e => e.kind === 'goal').map(e => ({ time: r2(e.time), team: e.team === 1 ? 0 : 1 }))
  const shots = played.events.filter(e => e.kind === 'strike' && e.action === 'shoot' && e.team === 1).length
  const want = row?.goals.map((g: { time: number, team: number }) => ({ time: r2(g.time), team: g.team }))
  console.log(JSON.stringify({ seed, arm, preset: name ?? 'hand-written', identical: JSON.stringify(goals) === JSON.stringify(want),
    score: played.final.score, rowScore: row?.score, candidateShots: [shots, row?.candidate.shots], goals }))
}
