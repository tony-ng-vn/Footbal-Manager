// A team is described by plain JSON so it can be saved, compared, put on a
// ladder and recorded. Hand-written settings come first. Learned parts are
// modules loaded by path, so an experiment adds a file in its own folder and
// never edits this core.
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'
import type { Belief, Direction, Pitch, Support, Team } from '../../../src/small-match/model.ts'
import type { SupportProfile } from '../../../src/small-match/team.ts'
import type { BrainOptions } from '../../../src/eleven/decisions.ts'
import type { CoachView, Plan, Role } from '../../../src/eleven/coaching.ts'
import type { Rng } from './rng.ts'

export const root = fileURLToPath(new URL('../../../', import.meta.url))
export type Env = '3v3' | '11v11'
export type HookName = 'support' | 'value' | 'release' | 'attention' | 'closeDown' | 'contest' | 'search'

export type ModuleSpec = {
  hook: HookName | HookName[] // what this module may replace or wrap
  module: string // repo-relative path to a .ts file exporting `create`
  params?: unknown // JSON handed to the factory, usually weights
  tag?: string // names this module's steps in a trajectory
}

export type TeamSpec = {
  label: string
  // 3v3 hand-written settings. Omitted values are the game's defaults.
  profile?: SupportProfile
  attention?: 'torso' | 'trackBall'
  peripheral?: number // cosine offset of the view cone, default 0. 11v11 sets it per role through `abilities`
  // Both formats: the brain's `lookAround` option. Omitted, the game's own default applies.
  lookAround?: boolean
  // 11v11 hand-written settings.
  plan?: string // a name from plans.ts, default 'possession'
  planValues?: Partial<Pick<Plan, 'width' | 'line' | 'press' | 'direct' | 'support'>>
  roles?: Record<string, Partial<Pick<Role, 'home' | 'attack' | 'defend' | 'duty'>>> // by shirt number
  abilities?: [number, number][] // [peripheral, lead] in role order
  // Hand-written brain settings the game leaves off by default, in both formats. Plain values only.
  brain?: Pick<BrainOptions, 'placeContact' | 'lookAround'>
  modules?: ModuleSpec[]
}

// One recorded decision. `act` is the raw sample whose log-probability is
// `logp`. Rewards are attached after the match from physical events.
export type Step = {
  agent: string, team: Team, tick: number, tag: string
  obs: number[], act: number[], logp: number, mask?: number[]
}

export type Hooks = Pick<BrainOptions, 'value' | 'release' | 'attention' | 'closeDown' | 'contest' | 'search'> & { support?: Support }

// A factory runs once per player per period (3v3: once per match, 11v11:
// once per half). It sees only this context and the private beliefs later
// passed to its hooks. `base` holds the hooks it is wrapping, so a module
// can add a learned correction to the hand-written choice.
export type ModuleContext = {
  env: Env, team: Team, sign: Direction, pitch: Pitch
  explore: boolean // false during evaluation: act deterministically
  rng: Rng // exploration noise only, independent of the match seed
  record: (step: Omit<Step, 'team' | 'tag'>) => void // no-op unless this team is collecting
  base: { support: Support, options: BrainOptions }
  role?: Role // 11v11 only
  plan?: Plan // 11v11 only, the live plan a coach may adjust
  // 3v3 only: this team's latest sideline sample, taken once a second in open
  // play. The same counts and territory the 11v11 coach reads, never a
  // player's memory. Undefined before the first sample. One function per team
  // per match, so it also identifies the team for a shared coach.
  touchline?: () => CoachView | undefined
}
export type ModuleFactory = (params: any, ctx: ModuleContext) => Hooks
export type Loaded = { spec: TeamSpec, factories: { spec: ModuleSpec, create: ModuleFactory, hooks: HookName[] }[] }

export function readSpec(path: string, from = process.cwd()): TeamSpec {
  const file = isAbsolute(path) ? path : resolve(from, path)
  const spec = JSON.parse(readFileSync(file, 'utf8')) as TeamSpec
  if (typeof spec.label !== 'string' || !spec.label) throw new Error(file + ' needs a label')
  return spec
}

// A CLI argument is a spec file or inline JSON.
export function specArg(text: string, from = process.cwd()): TeamSpec {
  return text.trim().startsWith('{') ? JSON.parse(text) : readSpec(text, from)
}

const all: HookName[] = ['support', 'value', 'release', 'attention', 'closeDown', 'contest', 'search']

export async function load(spec: TeamSpec): Promise<Loaded> {
  const factories = []
  for (const m of spec.modules ?? []) {
    const hooks = Array.isArray(m.hook) ? m.hook : [m.hook]
    if (!hooks.length || hooks.some(h => !all.includes(h))) throw new Error('Unknown hook in ' + m.module)
    if (isAbsolute(m.module) || m.module.includes('..')) throw new Error('Module paths are repo-relative: ' + m.module)
    const loaded = await import(resolve(root, m.module))
    if (typeof loaded.create !== 'function') throw new Error(m.module + ' must export create(params, ctx)')
    factories.push({ spec: m, create: loaded.create as ModuleFactory, hooks })
  }
  return { spec, factories }
}

// Apply a team's modules in order to one player's hand-written defaults.
export function build(team: Loaded, base: { support: Support, options: BrainOptions },
  ctx: Omit<ModuleContext, 'base' | 'rng' | 'record'>, rng: Rng, sink?: (step: Step) => void) {
  let { support, options } = base
  team.factories.forEach(({ spec, create, hooks }, index) => {
    const tag = spec.tag ?? spec.module
    const made = create(spec.params, {
      ...ctx, base: { support, options }, rng: rng.fork(index),
      record: sink ? step => {
        if (!Number.isFinite(step.logp) || ![...step.obs, ...step.act].every(Number.isFinite))
          throw new RangeError(`Non-finite step from ${tag}`)
        sink({ ...step, team: ctx.team, tag })
      } : () => {},
    })
    for (const key of Object.keys(made) as HookName[]) {
      if (made[key] === undefined) continue
      if (!hooks.includes(key)) throw new Error(`${spec.module} returned undeclared hook ${key}`)
      if (key === 'support') support = made.support!
      else options = { ...options, [key]: made[key] }
    }
  })
  return { support, options }
}

export const specDir = (path: string) => dirname(isAbsolute(path) ? path : resolve(process.cwd(), path))
export type { Belief }
