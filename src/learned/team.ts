// Apply a learned team's modules to one player's hand-written hooks, in order,
// exactly as research/rl/core/spec.ts `build` does. Each module sees the hooks
// built so far as its base, so a stack wraps rather than replaces.
import type { Support } from '../small-match/model.ts'
import type { BrainOptions } from '../eleven/decisions.ts'
import { factories } from './modules/index.ts'
import type { Context, Hooks, ModuleUse } from './types.ts'

export type Built = { support: Support, options: BrainOptions }

export function compose(modules: readonly ModuleUse[], base: Built, ctx: Omit<Context, 'base'>): Built {
  let { support, options } = base
  for (const m of modules) {
    if (m.use === 'finisher') continue // request-level: it wraps the finished brain instead
    const create = factories[m.use]
    if (!create) throw new RangeError(`The learned module ${m.use} is not available in this build`)
    const made = create(m.params, { ...ctx, base: { support, options } })
    for (const key of Object.keys(made) as (keyof Hooks)[]) {
      if (made[key] === undefined) continue
      if (key === 'support') support = made.support!
      else options = { ...options, [key]: made[key] }
    }
  }
  return { support, options }
}
