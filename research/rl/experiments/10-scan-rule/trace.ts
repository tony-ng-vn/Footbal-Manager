// A measuring module. It wraps the `attention` and `value` hooks, passes
// every call through unchanged and records what the player was looking at
// and what he knew. A traced team replays the untraced team exactly.
//
// One step per player observation. `obs` holds:
//  0 action index (see `actions`)
//  1 look held for the next observation: 0 none (back to the torso), 1 the ball, 2 away from the ball.
//    With the brain's `lookAround` option this is the look after that option, as the brain applies it
//  2 angle between that look and the ball, radians (0 when there is no look or no ball)
//  3 achieved gaze relative to the torso, radians
//  4 ball: 0 seen in this observation, 1 remembered, 2 unknown
//  5 the believed ball lies inside this observation's view cone (0 or 1)
//  6..9 teammates: remembered, seen within 0.6 s, seen in this observation, sum of ages
//  10..13 opponents: the same four
//  14 a kick was chosen in this observation (0 or 1)
//  15 passes the value step scored in that choice, 16 all options it scored
//  17 believed distance to the ball in metres (-1 when unknown)
//  18 restart (0 or 1), 19 keeper (0 or 1)
import type { ModuleFactory } from '../../core/spec.ts'
import type { Action } from '../../../../src/small-match/model.ts'
import { lookAround } from '../../../../src/small-match/perception/gaze.ts'
import { viewCutoff } from '../../../../src/small-match/perception/sight.ts'

export const actions: Action[] = ['scan', 'chase', 'receive', 'carry', 'pass', 'shoot', 'support', 'cover', 'press', 'hold']
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export const create: ModuleFactory = (_params, ctx) => {
  const { attention, value, peripheral = 0, lookAround: around } = ctx.base.options
  let choice = { tick: -1, passes: 0, options: 0 }
  return {
    value(belief, option, facts) {
      if (choice.tick !== belief.tick) choice = { tick: belief.tick, passes: 0, options: 0 }
      choice.options++
      if (facts.receiver) choice.passes++
      return value ? value(belief, option, facts) : facts.base
    },
    attention(view, action) {
      const asked = attention?.(view, action)
      // The brain applies its own `lookAround` after this hook. Record the look it will hold.
      const target = around ? lookAround(view, asked, peripheral) : asked
      const { self, ball, others, tick } = view
      const toBall = ball ? Math.atan2(ball.y - self.y, ball.x - self.x) : undefined
      const away = target === undefined || toBall === undefined ? 0 : Math.abs(wrap(target - toBall))
      const gaze = view.gaze ?? self.facing
      let inCone = 0, range = -1
      if (ball) {
        const x = ball.x - self.x, y = ball.y - self.y
        range = Math.hypot(x, y)
        const cutoff = viewCutoff(peripheral, Math.hypot(self.vx, self.vy))
        inCone = Number(x * Math.cos(gaze) + y * Math.sin(gaze) >= cutoff * range)
      }
      const mates = [0, 0, 0, 0], rivals = [0, 0, 0, 0]
      for (const p of others) {
        const row = p.team === self.team ? mates : rivals
        row[0]++
        if (p.age <= .6) row[1]++
        if (p.age === 0) row[2]++
        row[3] += p.age
      }
      const chose = choice.tick === tick
      ctx.record({ agent: self.id, tick, act: [0], logp: 0, obs: [
        actions.indexOf(action), target === undefined ? 0 : away < .02 ? 1 : 2, away, wrap(gaze - self.facing),
        !ball ? 2 : ball.age > 0 ? 1 : 0, inCone, ...mates, ...rivals,
        Number(chose), chose ? choice.passes : 0, chose ? choice.options : 0, range, Number(!!view.restart), Number(self.keeper),
      ] })
      return asked
    },
  }
}
