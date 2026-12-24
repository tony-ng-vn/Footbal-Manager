// One full 90-minute 11v11 match with learned teams on both sides, game path
// against research path. Two minutes rarely reach a shot, so this is where the
// finisher's correction (and every module over a whole match) is checked.
// Home: every module, the evolved plan, both brain options and the legal-leg
// finisher. Away: the no-limit finisher with placeContact, as evals-finishing plays it.
//   node research/rl/evals/parity/full.ts [--seed 1160000500] [--finishers] [--out research/rl/evals/parity/full-match.json]
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { check, type Descriptor, type Teams } from '../../../../src/learned/types.ts'
import { gamePath, hashes } from './paths.ts'
import { finisherPath } from './finisher.ts'
import { readPreset } from './presets.ts'

// --finishers plays the two finisher presets alone instead (home legal-leg, away no-limit), so a change from the
// default match can only come from the finisher.
const { values: v } = parseArgs({ options: { seed: { type: 'string', default: '1160000500' }, out: { type: 'string' },
  finishers: { type: 'boolean' } } })
const seed = Number(v.seed), seconds = 90 * 60
const modules = (names: string[]) => names.flatMap(n => readPreset('11v11', n)!.modules!)
const home = v.finishers ? readPreset('11v11', 'finisher')! : check({ ...readPreset('11v11', 'evolved-plan'), name: 'stack', label: 'Stack',
  brain: { lookAround: true, placeContact: true },
  modules: modules(['pass-value', 'release-timing', 'press-or-cover', 'offball', 'gaze', 'league-dna', 'finisher']) }, '11v11')
const away = v.finishers ? readPreset('11v11', 'finisher-unlimited')! : check({ name: 'finisher-placed', label: 'Finisher, placed',
  brain: { placeContact: true }, modules: modules(['finisher-unlimited']) }, '11v11')
const teams: Teams = [home, away]
const time = async <T>(run: () => Promise<T>) => { const t = performance.now(); const r = await run(); return [r, Math.round((performance.now() - t) / 1000)] as const }
const [game, gameS] = await time(async () => hashes(await gamePath('11v11', teams, seed, seconds)))
console.log('game', game, gameS + ' s')
const [research, researchS] = await time(async () => hashes(await finisherPath('11v11', teams, seed, seconds)))
console.log('research', research, researchS + ' s')
const [plain] = await time(async () => hashes(await gamePath('11v11', [undefined, undefined], seed, seconds)))
const same = game.eventHash === research.eventHash && game.finalHash === research.finalHash
console.log(same ? 'identical' : 'DIFFERENT', game.eventHash === plain.eventHash ? '(same as default play)' : '', 'default', plain.score.join('-'))
if (v.out) writeFileSync(v.out, JSON.stringify({ seed, seconds, teams: teams.map(d => (d as Descriptor).name), brain: teams.map(d => d?.brain ?? {}),
  home: (home.modules ?? []).map(m => m.use), away: (away.modules ?? []).map(m => m.use),
  game, research, plain, same, changed: game.eventHash !== plain.eventHash, wallSeconds: { game: gameS, research: researchS } }, null, 1) + '\n')
if (!same) process.exit(1)
