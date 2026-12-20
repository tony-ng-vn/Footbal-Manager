// The game imports no research weights. This adapter runs the exact trained
// forest in the ordinary 3v3 brain, one private history per footballer.
import type { Belief } from '../../../src/small-match/model.ts'
import { trackBall, type Attention } from '../../../src/small-match/index.ts'
import { decisionTicks } from '../drill.ts'
import { gap, reach, uncertaintyAt, type Look, type Motion } from '../perception.ts'
import { choose } from '../policy.ts'
import { evidence } from '../anticipation/policy.ts'
import { models, selected } from '../anticipation/frozen.ts'

export type Mode = 'body' | 'track' | 'learned'
export const memory = () => ({ left: 0, right: 0, next: 0, look: 0 as Look })

function estimate(p?: Motion & { age: number }) {
  return p && { x: p.x, y: p.y, vx: p.vx, vy: p.vy, age: p.age, uncertainty: uncertaintyAt(0, p.age) }
}

export function project({ self, others, ball, gaze }: Belief) {
  let passer, defender
  for (const p of others) {
    if (p.team === self.team) {
      if (ball && (!passer || gap(p, ball) < gap(passer, ball))) passer = p
    } else if (!defender || gap(p, self) < gap(defender, self)) defender = p
  }
  return { self, gaze: gaze ?? self.facing, ball: estimate(ball), passer, defender: estimate(defender) }
}

export function receiver(mode: Exclude<Mode, 'body'>, state = memory()): Attention {
  const features = evidence(state)
  return (view, action) => {
    if (action !== 'support' && action !== 'receive') {
      if (state.next) Object.assign(state, memory())
      return
    }
    if (mode === 'learned' && view.tick >= state.next) {
      state.look = choose(models[selected], features(project(view)))
      state.next = view.tick + decisionTicks
    }
    return state.look ? view.self.facing + state.look * reach : trackBall(view, action)
  }
}
