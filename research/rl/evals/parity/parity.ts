// Does the game play a learned preset exactly as the research harness does?
// For each preset and seed, play the game path and the research path (see
// paths.ts) and compare the event hash and the final-frame hash. Also record
// the default game on the same seed, so a preset that changes nothing shows up.
// The preset plays home on even-indexed seeds and away on odd ones.
//   node research/rl/evals/parity/parity.ts --format 11v11 --seconds 120 --count 8 [--presets a,b] [--out file]
// Seeds come from game-runtime's eval sub-block, 1,160,000,000 and up. Resumable with --out.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import type { Format, Teams } from '../../../../src/learned/types.ts'
import { gamePath, hashes, researchPath, type Hashes } from './paths.ts'
import { presetNames, readPreset } from './presets.ts'
import { finisherPath } from './finisher.ts'

export const first = 1_160_000_000
const { values: v } = parseArgs({ options: {
  format: { type: 'string', default: '11v11' }, seconds: { type: 'string' }, count: { type: 'string', default: '8' },
  offset: { type: 'string', default: '0' }, presets: { type: 'string' }, out: { type: 'string' },
} })
const format = v.format as Format
const seconds = Number(v.seconds ?? (format === '11v11' ? 120 : 60))
const count = Number(v.count), offset = Number(v.offset)
const names = v.presets?.split(',') ?? presetNames(format)
type Row = { preset: string, seed: number, side: 'home' | 'away', seconds: number, game: Hashes, research: Hashes,
  same: boolean, changed: boolean, researchPath: string, ms: number }
const rows: Row[] = v.out && existsSync(v.out) ? JSON.parse(readFileSync(v.out, 'utf8')).rows : []
const save = () => {
  if (!v.out) return
  mkdirSync(dirname(v.out), { recursive: true })
  const failed = rows.filter(r => !r.same).length
  writeFileSync(v.out, JSON.stringify({ format, seconds, seeds: [first + offset, first + offset + count - 1],
    checks: rows.length, identical: rows.length - failed, rows }, null, 1) + '\n')
}
const plain = new Map<number, Hashes>()
for (let i = 0; i < count; i++) {
  const seed = first + offset + i
  for (const name of names) {
    if (rows.some(r => r.preset === name && r.seed === seed && r.seconds === seconds)) continue
    const preset = readPreset(format, name)
    const side = i % 2 ? 'away' : 'home'
    const teams: Teams = side === 'home' ? [preset, undefined] : [undefined, preset]
    const started = performance.now()
    if (!plain.has(seed)) plain.set(seed, hashes(await gamePath(format, [undefined, undefined], seed, seconds)))
    const game = hashes(await gamePath(format, teams, seed, seconds))
    const finisher = preset?.modules?.some(m => m.use === 'finisher')
    const research = hashes(finisher ? await finisherPath(format, teams, seed, seconds) : await researchPath(format, teams, seed, seconds))
    const same = game.eventHash === research.eventHash && game.finalHash === research.finalHash
    const changed = game.eventHash !== plain.get(seed)!.eventHash
    rows.push({ preset: name, seed, side, seconds, game, research, same, changed,
      researchPath: finisher ? 'research forward.ts learned()' : 'research/rl/core/arena.ts', ms: Math.round(performance.now() - started) })
    console.log(`${format} ${name.padEnd(20)} ${seed} ${side} ${same ? 'identical' : 'DIFFERENT'}${changed ? '' : ' (same as default play)'} ${game.score.join('-')}`)
    save()
  }
}
save()
const bad = rows.filter(r => !r.same)
console.log(`${rows.length - bad.length} of ${rows.length} checks identical`)
if (bad.length) process.exit(1)
