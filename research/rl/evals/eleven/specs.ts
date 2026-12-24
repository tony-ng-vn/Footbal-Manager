// Writes one TeamSpec per condition and side into specs/, from each
// experiment's own frozen spec. The possession side keeps the reference
// possession plan, the pressing side the reference pressing plan (`intensity`);
// everything else the experiment froze (plan numbers, brain options, modules
// and their weights) is copied unchanged. Run from the repository root:
//   node --no-warnings research/rl/evals/eleven/specs.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { TeamSpec } from '../../core/spec.ts'

export const dir = 'research/rl/evals/eleven/specs'
const X = 'research/rl/experiments'
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as TeamSpec

// id, preset name, label, source spec, styles it exists for.
export const conditions: { id: string, preset: string, label: string, source?: string, extra?: Partial<TeamSpec>,
  styles: ('possession' | 'pressing')[], note?: string, control?: true }[] = [
  { id: '01-evolved-plan', preset: 'evolved-plan', label: 'Evolved plan', source: `${X}/01-coach-plan-es/specs/final.json`,
    styles: ['possession'], note: 'Five plan numbers evolved for the possession side only.' },
  { id: '10-look-around', preset: 'look-around', label: 'Look around', extra: { lookAround: true }, styles: ['possession', 'pressing'] },
  { id: '09-place-contact', preset: 'place-contact', label: 'Place contact', extra: { brain: { placeContact: true } },
    styles: ['possession', 'pressing'] },
  { id: '06-gaze', preset: 'gaze', label: 'Learned gaze', source: `${X}/06-learned-gaze/specs/final11.json`, styles: ['possession', 'pressing'] },
  { id: '02-pass-value', preset: 'pass-value', label: 'Pass value', source: `${X}/02-pass-choice-value/specs/final-11v11.json`,
    styles: ['possession', 'pressing'] },
  { id: '03-release-timing', preset: 'release-timing', label: 'Release timing', source: `${X}/03-release-timing-ppo/specs/final-11v11.json`,
    styles: ['possession', 'pressing'] },
  { id: '04-press-or-cover', preset: 'press-or-cover', label: 'Press or cover', source: `${X}/04-press-or-cover/specs/final-11v11.json`,
    styles: ['possession', 'pressing'] },
  { id: '05-offball', preset: 'offball', label: 'Off-ball positions', source: `${X}/05-offball-mappo/specs/transfer-11v11.json`,
    styles: ['possession', 'pressing'] },
  { id: '08-league-dna', preset: 'league-dna', label: 'League DNA', source: `${X}/08-selfplay-league/specs/transfer-11v11.json`,
    styles: ['possession', 'pressing'] },
  // Follow-up 1: a control, never a component of a stack.
  { id: 'shoot-more', preset: 'shoot-more', label: 'Shoot more', source: `${X}/02-pass-choice-value/specs/control-flat-dose-11v11.json`,
    styles: ['possession', 'pressing'], control: true,
    note: "Experiment 02's flat dose with no learned conditions: every shot +2.5, every pass -1.9, through the same value hook." },
]
export const plans = { possession: 'possession', pressing: 'intensity' } as const
export const reference = (side: 'possession' | 'pressing') => join(dir, `reference-${side}.json`)
export const specPath = (id: string, side: 'possession' | 'pressing') => join(dir, `${id}-${side}.json`)

export function make(c: typeof conditions[number], side: 'possession' | 'pressing'): TeamSpec {
  const { label: _l, plan: _p, ...frozen } = c.source ? read(c.source) : {} as TeamSpec
  return { label: `${c.label} (${side})`, plan: plans[side], ...frozen, ...c.extra }
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? '')).href) {
  mkdirSync(dir, { recursive: true })
  const write = (path: string, spec: TeamSpec) => writeFileSync(path, JSON.stringify(spec) + '\n')
  write(reference('possession'), { label: 'Hand-written (possession)', plan: 'possession' })
  write(reference('pressing'), { label: 'Hand-written (pressing)', plan: 'intensity' })
  for (const c of conditions) for (const side of c.styles) write(specPath(c.id, side), make(c, side))
  console.error('wrote specs to ' + dir)
}
