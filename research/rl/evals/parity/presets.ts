// The game's learned presets, made from the frozen research specs and weights.
// `--write` writes src/learned/presets/<format>/<name>.json. `--check` fails if
// any written preset differs from what its frozen source would produce now.
//   node research/rl/evals/parity/presets.ts --check
//   node research/rl/evals/parity/presets.ts --write [--only look-around,place-contact]
// It also maps a preset back to the research TeamSpec that plays the same
// side of the game's fixture, so research tools can replay a game URL.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { reference } from '../../../../src/eleven/match.ts'
import type { Descriptor, Format, ModuleName, ModuleUse, Teams } from '../../../../src/learned/types.ts'
import { check } from '../../../../src/learned/types.ts'
import { readSpec, root, type HookName, type ModuleSpec, type TeamSpec } from '../../core/spec.ts'

export const presetDir = join(root, 'src/learned/presets')
const X = 'research/rl/experiments/'

// Research module file and hooks for each game module. The finisher is not a
// TeamSpec module in research: it wraps the whole brain (see finisher.ts here).
export const researchModules: Record<Exclude<ModuleName, 'finisher'>, { module: string, hook: HookName | HookName[] }> = {
  'pass-value': { module: X + '02-pass-choice-value/value.ts', hook: 'value' },
  'release-timing': { module: X + '03-release-timing-ppo/release.ts', hook: 'release' },
  'press-or-cover': { module: X + '04-press-or-cover/choice.ts', hook: 'closeDown' },
  'offball': { module: X + '05-offball-mappo/offball.ts', hook: 'support' },
  'gaze': { module: X + '06-learned-gaze/gaze.ts', hook: 'attention' },
  'team-dna': { module: X + '08-selfplay-league/dna.ts', hook: ['support', 'value', 'release', 'contest', 'attention'] },
}
const byPath = new Map(Object.entries(researchModules).map(([use, m]) => [m.module, use as ModuleName]))

type Source = { name: string, label: string, experiment: string, source: string, note?: string, weights?: true }
export const sources: Record<Format, Source[]> = {
  '11v11': [
    { name: 'evolved-plan', label: 'Evolved plan', experiment: '01-coach-plan-es', source: X + '01-coach-plan-es/specs/final.json' },
    { name: 'pass-value', label: 'Pass value', experiment: '02-pass-choice-value', source: X + '02-pass-choice-value/specs/final-11v11.json' },
    { name: 'release-timing', label: 'Release timing', experiment: '03-release-timing-ppo', source: X + '03-release-timing-ppo/specs/final-11v11.json' },
    { name: 'press-or-cover', label: 'Press or cover', experiment: '04-press-or-cover', source: X + '04-press-or-cover/specs/final-11v11.json' },
    { name: 'offball', label: 'Off-ball runs', experiment: '05-offball-mappo', source: X + '05-offball-mappo/specs/transfer-11v11.json' },
    { name: 'gaze', label: 'Learned gaze', experiment: '06-learned-gaze', source: X + '06-learned-gaze/specs/final11.json' },
    { name: 'finisher', label: 'Finisher', experiment: '07-finishing-vs-keeper', source: X + '07-finishing-vs-keeper/weights/final-legal.json', weights: true,
      note: 'The legal-leg forward, active while a player\'s own plan is a shot at goal. The game has no leg limit.' },
    { name: 'finisher-unlimited', label: 'Finisher (no leg limit)', experiment: '07-finishing-vs-keeper', source: X + '07-finishing-vs-keeper/weights/final-unlimited.json', weights: true,
      note: 'The forward trained without the research leg limit, as the game plays.' },
    { name: 'league-dna', label: 'League DNA', experiment: '08-selfplay-league', source: X + '08-selfplay-league/specs/final.json',
      note: 'In 11v11 only the on-ball genes (shoot, pass, direct) apply.' },
    { name: 'place-contact', label: 'Place contact', experiment: '09-shot-placement', source: X + '09-shot-placement/specs/placed-11v11.json' },
    { name: 'look-around', label: 'Look around', experiment: '10-scan-rule', source: X + '10-scan-rule/specs/around.json' },
    { name: 'best', label: 'Best stack', experiment: 'evals-eleven', source: 'research/rl/evals/eleven/specs/best.json',
      note: 'The evals-eleven stack for the possession side: 01 plan numbers, lookAround, placeContact, 02 pass value, 05 off-ball. Its plan replaces the side\'s own; on the pressing side use best-pressing.' },
    { name: 'best-pressing', label: 'Best stack (pressing)', experiment: 'evals-eleven', source: 'research/rl/evals/eleven/specs/best-pressing.json',
      note: 'The evals-eleven stack for the pressing side: lookAround, placeContact, 02 pass value, 05 off-ball, on the side\'s own plan (01 has no pressing plan).' },
    { name: 'shoot-more', label: 'Shoot more', experiment: '02-pass-choice-value', source: X + '02-pass-choice-value/specs/control-flat-dose-11v11.json',
      note: 'Control: the hand-written team with only experiment 02\'s flat dose, every shot +2.5 and every pass -1.9, on the side\'s own plan. No learned conditions.' },
    { name: 'best-skills', label: 'Best skills', experiment: 'evals-eleven', source: 'research/rl/evals/eleven/specs/best-skills.json',
      note: 'The evals-eleven stack without 02, for the possession side: 01 plan numbers, lookAround, placeContact, 05 off-ball. Its plan replaces the side\'s own; on the pressing side use best-skills-pressing.' },
    { name: 'best-skills-pressing', label: 'Best skills (pressing)', experiment: 'evals-eleven', source: 'research/rl/evals/eleven/specs/best-skills-pressing.json',
      note: 'The evals-eleven stack without 02, for the pressing side: lookAround, placeContact, 05 off-ball, on the side\'s own plan.' },
  ],
  '3v3': [
    { name: 'pass-value', label: 'Pass value', experiment: '02-pass-choice-value', source: X + '02-pass-choice-value/specs/final.json' },
    { name: 'release-timing', label: 'Release timing', experiment: '03-release-timing-ppo', source: X + '03-release-timing-ppo/specs/final.json' },
    { name: 'press-or-cover', label: 'Press or cover', experiment: '04-press-or-cover', source: X + '04-press-or-cover/specs/final.json' },
    { name: 'offball', label: 'Off-ball runs', experiment: '05-offball-mappo', source: X + '05-offball-mappo/specs/final.json' },
    { name: 'gaze', label: 'Learned gaze', experiment: '06-learned-gaze', source: X + '06-learned-gaze/specs/final.json' },
    { name: 'finisher', label: 'Finisher', experiment: '07-finishing-vs-keeper', source: X + '07-finishing-vs-keeper/weights/final-legal.json', weights: true,
      note: 'The legal-leg forward, active while a player\'s own plan is a shot at goal. The game has no leg limit.' },
    { name: 'finisher-unlimited', label: 'Finisher (no leg limit)', experiment: '07-finishing-vs-keeper', source: X + '07-finishing-vs-keeper/weights/final-unlimited.json', weights: true,
      note: 'The forward trained without the research leg limit, as the game plays.' },
    { name: 'league-champion', label: 'League champion', experiment: '08-selfplay-league', source: X + '08-selfplay-league/specs/final.json' },
    { name: 'shoot-from-anywhere', label: 'Shoots from anywhere', experiment: 'showcase', source: 'research/rl/showcase/specs/shoot-from-anywhere.json',
      note: 'Showcase control: the hand-written team with only the 08 shot gene changed.' },
    { name: 'look-around', label: 'Look around', experiment: '10-scan-rule', source: X + '10-scan-rule/specs/around3.json' },
    { name: 'best', label: 'Best 3v3 stack', experiment: 'evals-small', source: 'research/rl/evals/small/specs/best.json',
      note: 'The evals-small stack rule kept nothing on top of the league champion, so this plays exactly as league-champion.' },
  ],
}

// One preset from its frozen source. Module presets keep the side's own plan.
export function make(format: Format, s: Source): Descriptor {
  const head = { name: s.name, label: s.label, experiment: s.experiment, source: s.source, ...(s.note ? { note: s.note } : {}) }
  if (s.weights) {
    const { net } = JSON.parse(readFileSync(join(root, s.source), 'utf8'))
    return check({ ...head, modules: [{ use: 'finisher', params: { net } }] }, format)
  }
  const spec = readSpec(join(root, s.source))
  const d: Descriptor = { ...head }
  if (format === '11v11') {
    if (spec.planValues) {
      d.plan = (spec.plan ?? 'possession') as Descriptor['plan']
      d.planValues = spec.planValues
    }
    if (spec.roles || spec.abilities) throw new Error(s.source + ': roles and abilities are not presets')
  } else {
    if (spec.profile) d.profile = spec.profile
    if (spec.attention) d.attention = spec.attention as 'trackBall'
    if (spec.peripheral !== undefined) d.peripheral = spec.peripheral
  }
  const brain = { ...(spec.lookAround === undefined ? {} : { lookAround: spec.lookAround }), ...spec.brain }
  if (Object.keys(brain).length) d.brain = brain
  if (spec.modules?.length) d.modules = spec.modules.map((m): ModuleUse => {
    const use = byPath.get(m.module)
    if (!use) throw new Error(s.source + ': no game module for ' + m.module)
    return { use, params: m.params }
  })
  return check(d, format)
}

// One number array per line keeps weight files short and diffs readable.
export const format = (d: Descriptor) => JSON.stringify(d, null, 1)
  .replace(/\[\s*\n\s*(-?[\d.e+-]+(?:,\s*\n\s*-?[\d.e+-]+)*)\s*\n\s*\]/g, (_, list: string) => '[' + list.split(/,\s*/).join(',') + ']') + '\n'
export const presetPath = (format: Format, name: string) => join(presetDir, format, name + '.json')
export function readPreset(format: Format, name: string): Descriptor | undefined {
  if (name === 'hand-written') return
  return check(JSON.parse(readFileSync(presetPath(format, name), 'utf8')), format)
}
export const presetNames = (format: Format) =>
  existsSync(join(presetDir, format)) ? readdirSync(join(presetDir, format)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort() : []

// The research TeamSpec that plays one side of the game's fixture: the
// reference plan of that side (home possession, away intensity) with that
// side's own abilities, then the preset. The finisher has no TeamSpec form.
const abilities = (side: 0 | 1) => reference(0).teams[side].roster.map(p => [p.peripheral, p.lead] as [number, number])
export function toSpec(format: Format, d: Descriptor | undefined, side: 0 | 1): TeamSpec {
  if (d?.modules?.some(m => m.use === 'finisher')) throw new Error(d.name + ': the finisher has no research TeamSpec')
  const modules: ModuleSpec[] | undefined = d?.modules?.map(m => {
    const r = researchModules[m.use as Exclude<ModuleName, 'finisher'>]
    return { hook: r.hook, module: r.module, params: m.params }
  })
  const spec: TeamSpec = { label: d?.name ?? 'hand-written' }
  if (format === '11v11') {
    spec.plan = d?.plan ?? (side ? 'intensity' : 'possession')
    if (d?.planValues) spec.planValues = d.planValues
    if (d?.plan) spec.abilities = abilities(side)
  } else {
    if (d?.profile) spec.profile = d.profile
    if (d?.attention) spec.attention = d.attention
    if (d?.peripheral !== undefined) spec.peripheral = d.peripheral
  }
  if (d?.brain) spec.brain = d.brain
  if (modules?.length) spec.modules = modules
  return spec
}
export const teamsOf = (format: Format, home: string, away: string): Teams => [readPreset(format, home), readPreset(format, away)]

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { write: { type: 'boolean' }, check: { type: 'boolean' }, only: { type: 'string' } } })
  const only = v.only?.split(',')
  let bad = 0
  for (const fmt of ['11v11', '3v3'] as Format[]) {
    for (const s of sources[fmt]) {
      if (only && !only.includes(s.name)) continue
      const text = format(make(fmt, s))
      const path = presetPath(fmt, s.name)
      if (v.write) {
        mkdirSync(join(presetDir, fmt), { recursive: true })
        writeFileSync(path, text)
        console.log('wrote', path.slice(root.length))
      } else if (existsSync(path) && readFileSync(path, 'utf8') !== text) {
        bad++
        console.error('differs from its frozen source:', path.slice(root.length))
      }
    }
  }
  if (bad) process.exit(1)
  if (!v.write) console.log('Every written preset matches its frozen source.')
}
