import { TICK_HZ } from '../../types.ts'
import { atan2, cos, sin } from '../angles.ts'
import type { Action, Belief } from '../model.ts'
import { viewCutoff } from './sight.ts'

// A world bearing for the next observation. Undefined returns toward the
// torso. Keep each policy pure so copied player memories can resume a turn.
export type Attention = (view: Belief, action: Action) => number | undefined
export type GazeMemory = { direction?: number, target?: number, tick?: number }

// Combined eye and head bearing, not neck rotation. Same limits as the
// receiver study. A torso turn can move the reachable arc during a glance.
const reach = 105 * Math.PI / 180
const step = 400 * Math.PI / 180 / TICK_HZ
const limit = (a: number, r: number) => Math.max(-r, Math.min(r, a))
const wrap = (a: number) => atan2(sin(a), cos(a))

export function turn(gaze: GazeMemory, facing: number, tick: number) {
  if (gaze.direction === undefined || gaze.tick !== tick - 1) {
    gaze.direction = facing
  } else {
    const from = wrap(gaze.direction - facing)
    const to = gaze.target === undefined ? 0 : limit(wrap(gaze.target - facing), reach)
    gaze.direction = facing + limit(from + limit(to - from, step), reach)
  }
  gaze.tick = tick
}

// A simple reference policy. Even a ball tracker can only aim at its last
// estimate and must still turn through the intervening angles.
export const trackBall: Attention = ({ ball, self }) =>
  ball && atan2(ball.y - self.y, ball.x - self.x)

// A look only has to keep the ball inside the view cone, not at its centre.
// Turn a look at the ball, or no look, towards the teammate seen longest
// ago. Stop one gaze step inside the edge of the cone, so that a single
// observation is enough to look back. A glance away from the ball was asked
// for its own reason and is kept. The choice reads only this belief.
export function lookAround(view: Belief, look: number | undefined, peripheral = 0) {
  const { self, ball, others } = view
  if (!ball) return look
  const toBall = atan2(ball.y - self.y, ball.x - self.x)
  if (look !== undefined && Math.abs(wrap(look - toBall)) > 1e-9) return look
  let stalest: Belief['others'][number] | undefined
  for (const p of others) if (p.team === self.team && p.age > (stalest?.age ?? 0)) stalest = p
  if (!stalest) return look
  const cutoff = limit(viewCutoff(peripheral, Math.hypot(self.vx, self.vy)), 1)
  const room = Math.max(0, atan2(Math.sqrt(1 - cutoff * cutoff), cutoff) - step)
  return toBall + limit(wrap(atan2(stalest.y - self.y, stalest.x - self.x) - toBall), room)
}
