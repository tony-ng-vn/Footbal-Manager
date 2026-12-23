// The 3v3 policies under evaluation, by the shared preset names, with the
// frozen spec each experiment committed and the skill measure it is judged on.
// Research only.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SmallSpec } from './game.ts'

export const root = resolve(import.meta.dirname, '../../../..')
export type Policy = { id: string, experiment: string, label: string, path: string, spec: SmallSpec, skill: string }
const read = (path: string): SmallSpec => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const entry = (id: string, experiment: string, label: string, path: string, skill: string): Policy =>
  ({ id, experiment, label, path, spec: read(path), skill })

export const handWritten = entry('hand-written', 'game', 'Hand-written', 'research/rl/evals/small/specs/hand-written.json', 'none')
export const shootAnywhere = entry('shoot-from-anywhere', 'showcase', 'Shoot from anywhere (control)',
  'research/rl/showcase/specs/shoot-from-anywhere.json', 'shots')
export const learnedPolicies: Policy[] = [
  entry('pass-value', '02', 'Pass value', 'research/rl/experiments/02-pass-choice-value/specs/final.json', 'pass/shot mix'),
  entry('release-timing', '03', 'Release timing', 'research/rl/experiments/03-release-timing-ppo/specs/final.json', 'waits, turnovers after a release'),
  entry('press-or-cover', '04', 'Press or cover', 'research/rl/experiments/04-press-or-cover/specs/final.json', 'balls won back within 5 s'),
  entry('offball', '05', 'Off-ball positions', 'research/rl/experiments/05-offball-mappo/specs/final.json', 'goals and shots conceded, line height'),
  entry('gaze', '06', 'Gaze', 'research/rl/experiments/06-learned-gaze/specs/final.json', 'fresh teammates when deciding, receptions'),
  entry('finisher', '07', 'Finisher', 'research/rl/evals/small/specs/finisher.json', 'shot conversion'),
  entry('league-champion', '08', 'League champion', 'research/rl/experiments/08-selfplay-league/specs/final.json', 'shot distance'),
  entry('look-around', '10', 'Look around', 'research/rl/experiments/10-scan-rule/specs/around3.json', 'direct receptions'),
]
export const policies: Policy[] = [handWritten, shootAnywhere, ...learnedPolicies]
export const byId = (id: string) => {
  const p = [...policies, ...extra].find(p => p.id === id)
  if (!p) throw new RangeError('Unknown policy ' + id)
  return p
}
// Filled in by the stack definition once it exists.
export const extra: Policy[] = []
