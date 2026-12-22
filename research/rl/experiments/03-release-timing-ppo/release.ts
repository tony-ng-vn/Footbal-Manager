// The learned release decision. At the first request to swing, a small
// network chooses between starting the kick now, holding the swing for one
// observation, or holding it and choosing a new kick at the next look.
// With no network and no rule it always goes, which replays the game exactly.
import type { ModuleFactory } from '../../core/spec.ts'
import { blank, observe, remember } from './features.ts'
import { choices, prepare, type Params } from './policy.ts'

export const create: ModuleFactory = (params: Params | undefined, ctx) => {
  const policy = prepare(params)
  const wait = blank() // this player's own memory of its recent looks
  const base = ctx.base.options.release
  return {
    release(view, plan) {
      const before = base?.(view, plan) ?? 'go'
      if (before !== 'go' || !policy.active || !policy.eligible(plan.action)) return before
      const obs = observe(view, plan, ctx.sign, ctx.pitch, wait)
      // A wait that has reached the limit ends with a swing. Nothing to learn there.
      if (!policy.free(obs)) {
        remember(wait, view.tick, obs, false)
        return 'go'
      }
      const { choice, logp } = policy.choose(obs, ctx.rng, ctx.explore)
      ctx.record({ agent: view.self.id, tick: view.tick, obs, act: [choice], logp })
      remember(wait, view.tick, obs, choice !== 0)
      return choices[choice]
    },
  }
}
