// Worked example of a learned module, used only to prove the plumbing.
// It wraps the brain's `release` hook: when a kick is about to start, a tiny
// network picks "go" or "delay" from four private features. With no
// network it always says "go", which leaves the match unchanged.
import { categorical, check, forward, type Mlp } from '../../core/mlp.ts'
import type { ModuleFactory } from '../../core/spec.ts'

export const create: ModuleFactory = (params: { net?: Mlp } | undefined, ctx) => {
  const net = params?.net && check(params.net, 4, 2)
  return {
    release(view, plan) {
      if (!net) return 'go'
      // Only what this player has seen: requested swing, the nearest
      // remembered opponent, and how old the ball sighting is.
      let nearest = 10
      for (const p of view.others) if (p.team !== view.self.team)
        nearest = Math.min(nearest, Math.hypot(p.x - view.self.x, p.y - view.self.y) + 2 * p.age)
      const obs = [plan.swing / 12, nearest / 10, view.ball?.age ?? 1, 1]
      const { choice, logp } = categorical(forward(net, obs), ctx.rng, ctx.explore)
      ctx.record({ agent: view.self.id, tick: view.tick, obs, act: [choice], logp })
      return choice === 0 ? 'go' : 'delay'
    },
  }
}
