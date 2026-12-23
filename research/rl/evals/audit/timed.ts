// A pass-through module that times another module's hooks. It hands the
// inner module a context whose base hooks are timed too, so the learned
// part's own cost is the hook time minus the hand-written time inside it.
// Behaviour is unchanged: the same inner hooks run on the same beliefs.
// Research only, for research/rl/evals/audit/perf.ts.
import type { Hooks, ModuleContext, ModuleFactory } from '../../core/spec.ts'

const paths = [
  'research/rl/experiments/02-pass-choice-value/value.ts',
  'research/rl/experiments/03-release-timing-ppo/release.ts',
  'research/rl/experiments/04-press-or-cover/choice.ts',
  'research/rl/experiments/05-offball-mappo/offball.ts',
  'research/rl/experiments/06-learned-gaze/gaze.ts',
  'research/rl/experiments/08-selfplay-league/dna.ts',
]
const root = new URL('../../../../', import.meta.url)
const inner = new Map<string, ModuleFactory>()
for (const path of paths) inner.set(path, (await import(new URL(path, root).href)).create)

export type Clock = { calls: number, ms: number, baseCalls: number, baseMs: number }
export const clocks = new Map<string, Clock>()
export function reset() { clocks.clear() }
const clock = (hook: string) => {
  let c = clocks.get(hook)
  if (!c) clocks.set(hook, c = { calls: 0, ms: 0, baseCalls: 0, baseMs: 0 })
  return c
}
let depth = 0
function time<F extends (...args: any[]) => any>(f: F, hook: string, base: boolean): F {
  return ((...args: any[]) => {
    const c = clock(hook)
    const started = performance.now()
    depth++
    try { return f(...args) } finally {
      depth--
      const ms = performance.now() - started
      if (base) { if (depth > 0) { c.baseCalls++; c.baseMs += ms } } else { c.calls++; c.ms += ms }
    }
  }) as F
}

export const create: ModuleFactory = (params: { module: string, params: unknown }, ctx: ModuleContext): Hooks => {
  const make = inner.get(params.module)
  if (!make) throw new Error('timed.ts does not know ' + params.module)
  const options = { ...ctx.base.options }
  for (const key of ['value', 'release', 'attention', 'closeDown', 'contest', 'search'] as const)
    if (typeof options[key] === 'function') (options as any)[key] = time(options[key] as any, key, true)
  const hooks = make(params.params, { ...ctx, base: { support: time(ctx.base.support, 'support', true), options } })
  const out: Hooks = {}
  for (const [key, f] of Object.entries(hooks)) if (typeof f === 'function') (out as any)[key] = time(f, key, false)
  return out
}
