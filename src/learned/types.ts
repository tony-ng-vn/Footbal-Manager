// A learned team is plain JSON: the game's own settings first, then learned
// modules with frozen weights. It crosses postMessage unchanged, so the 11v11
// worker builds the same team the page asked for. See README.md.
import type { Belief, Direction, Pitch, Support, Team } from '../small-match/model.ts'
import type { SupportProfile } from '../small-match/team.ts'
import type { BrainOptions } from '../eleven/decisions.ts'
import type { Plan, Role } from '../eleven/coaching.ts'

export type Format = '11v11' | '3v3'
export type PlanName = 'possession' | 'intensity'
export type PlanValues = Partial<Pick<Plan, 'width' | 'line' | 'press' | 'direct' | 'support'>>
export type ModuleName = 'pass-value' | 'release-timing' | 'press-or-cover' | 'offball' | 'gaze' | 'finisher' | 'team-dna'
export type ModuleUse = { use: ModuleName, params?: unknown }

export type Descriptor = {
  name: string // the preset name, also its file name
  label: string // shown beside the team in the scoreboard
  experiment?: string // research experiment the weights come from
  source?: string // repo-relative research spec the preset was made from
  note?: string
  // 11v11: the reference plan to start from (default: the side's own plan) and numbers to change.
  plan?: PlanName
  planValues?: PlanValues
  // 3v3: the hand-written team's own settings.
  profile?: SupportProfile
  attention?: 'trackBall'
  peripheral?: number
  // Both formats: hand-written brain options the game leaves off by default.
  brain?: Pick<BrainOptions, 'placeContact' | 'lookAround'>
  modules?: ModuleUse[] // applied in order, each wrapping what came before
}
export type Teams = [Descriptor | undefined, Descriptor | undefined]

// What a module may read when it is built. Built once per player per period
// (3v3: once per match, 11v11: once per half), like the research harness.
// `base` holds the hand-written hooks it wraps.
export type Hooks = Pick<BrainOptions, 'value' | 'release' | 'attention' | 'closeDown' | 'contest' | 'search'> & { support?: Support }
export type Context = {
  env: Format, team: Team, sign: Direction, pitch: Pitch
  base: { support: Support, options: BrainOptions }
  role?: Role // 11v11 only
  plan?: Plan // 11v11 only
}
export type Factory = (params: any, ctx: Context) => Hooks
export type { Belief }

const keys: Record<Format, string[]> = {
  '11v11': ['name', 'label', 'experiment', 'source', 'note', 'plan', 'planValues', 'brain', 'modules'],
  '3v3': ['name', 'label', 'experiment', 'source', 'note', 'profile', 'attention', 'peripheral', 'brain', 'modules'],
}
export const moduleNames: ModuleName[] = ['pass-value', 'release-timing', 'press-or-cover', 'offball', 'gaze', 'finisher', 'team-dna']

// Reject anything this runtime would silently ignore. A typo must not play as the hand-written team.
export function check(value: unknown, format: Format): Descriptor {
  const d = value as Descriptor
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new TypeError('A learned team must be an object')
  if (typeof d.name !== 'string' || !d.name || typeof d.label !== 'string' || !d.label)
    throw new TypeError('A learned team needs a name and a label')
  for (const key of Object.keys(d))
    if (!keys[format].includes(key)) throw new RangeError(`${d.name}: "${key}" has no meaning in ${format}`)
  if (d.plan !== undefined && d.plan !== 'possession' && d.plan !== 'intensity') throw new RangeError(`${d.name}: unknown plan ${d.plan}`)
  for (const [key, number] of Object.entries(d.planValues ?? {}))
    if (!['width', 'line', 'press', 'direct', 'support'].includes(key) || !Number.isFinite(number))
      throw new RangeError(`${d.name}: invalid plan value ${key}`)
  if (d.attention !== undefined && d.attention !== 'trackBall') throw new RangeError(`${d.name}: unknown attention ${d.attention}`)
  if (d.peripheral !== undefined && !Number.isFinite(d.peripheral)) throw new RangeError(`${d.name}: invalid peripheral`)
  for (const key of Object.keys(d.brain ?? {}))
    if (key !== 'placeContact' && key !== 'lookAround') throw new RangeError(`${d.name}: unknown brain option ${key}`)
  for (const m of d.modules ?? [])
    if (!moduleNames.includes(m?.use)) throw new RangeError(`${d.name}: unknown module ${m?.use}`)
  if (d.modules?.filter(m => m.use === 'finisher').length! > 1) throw new RangeError(`${d.name}: at most one finisher`)
  return d
}
