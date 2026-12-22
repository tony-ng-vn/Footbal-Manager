// How large is the learned correction on the options a player actually weighs?
// Wraps value.ts, tallies (returned score - hand-written score) per option kind
// over every option scored in open play, and prints the mean. Demo seeds only.
//   node research/rl/experiments/02-pass-choice-value/dose.mts --spec specs/final.json --count 8
// Named .mts on purpose: the match cache fingerprints every .ts file in this folder, and this
// tool, which no match imports, must not invalidate the cached games of the final.
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { play3 } from '../../core/arena.ts'
import { seeds } from '../../core/seeds.ts'
import { readSpec, type ModuleFactory, type TeamSpec } from '../../core/spec.ts'
import { create as inner } from './value.ts'

type Tally = Record<string, { n: number, sum: number, sq: number }>
const tally = ((globalThis as any).__dose ??= {}) as Tally

export const create: ModuleFactory = (params, ctx) => {
  const hooks = inner(params, ctx)
  const before = ctx.base.options.value
  return {
    value(belief, option, facts) {
      const out = hooks.value!(belief, option, facts)
      if (!belief.restart) {
        const base = before ? before(belief, option, facts) : facts.base
        const t = (tally[option.action] ??= { n: 0, sum: 0, sq: 0 })
        const d = out - base
        t.n++; t.sum += d; t.sq += d * d
      }
      return out
    },
  }
}

// No top-level await: the arena imports this same file as the module, which must finish loading first.
async function main() {
  const { values: v } = parseArgs({ options: { spec: { type: 'string' }, count: { type: 'string', default: '8' }, offset: { type: 'string', default: '900000' } } })
  const here = 'research/rl/experiments/02-pass-choice-value'
  const spec = readSpec(resolve(here, v.spec!))
  const wrapped: TeamSpec = { ...spec, modules: spec.modules!.map(m => ({ ...m, module: here + '/dose.mts' })) }
  const baseline: TeamSpec = { label: 'baseline' }
  for (const seed of seeds('02-pass-choice-value', 'demo', Number(v.count), Number(v.offset))) {
    await play3(wrapped, baseline, seed)
    await play3(baseline, wrapped, seed)
  }
  for (const [kind, t] of Object.entries(tally)) {
    const mean = t.sum / t.n
    console.log(`${kind}: ${t.n} options scored, mean correction ${mean.toFixed(3)}, sd ${Math.sqrt(Math.max(0, t.sq / t.n - mean * mean)).toFixed(3)}`)
  }
}
if (process.argv[1] && resolve(process.argv[1]).endsWith('/dose.mts')) void main()
