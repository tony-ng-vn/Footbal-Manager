// An audit control for experiment 04 in 11v11, not a policy. The 11v11 squad's support shape keeps
// private memory (src/eleven/decisions.ts, `support` writes phase.offer, offset and marking), and 04's
// module asks it whenever its nets choose cover, then chases anyway if the shape does not offer cover.
// This control asks the shape on exactly those ticks and always chases, so against the hand-written team
// it measures what the question alone does, and against 04's module what the cover choices add.
// Research only.
import { chooser, features, type Params } from '../../experiments/04-press-or-cover/choice.ts'
import type { ModuleFactory } from '../../core/spec.ts'

export const create: ModuleFactory = (params: Params | undefined, ctx) => {
  const choose = chooser(params)
  if (!choose || ctx.env === '3v3') return {}
  const base = ctx.base.options.closeDown, { support } = ctx.base
  return {
    closeDown(view) {
      const press = base?.(view)
      const ball = view.ball
      if (press?.action !== 'press' || !ball || ball.age !== 0) return press
      const goal = { x: -ctx.sign * ctx.pitch.length / 2, y: 0 }
      const proxy = { x: ball.x + .42 * (goal.x - ball.x), y: ball.y + .42 * (goal.y - ball.y) }
      if (choose(features(view, proxy, ctx.sign, ctx.pitch))) support(view) // asked, answer discarded
      return press
    },
  }
}
