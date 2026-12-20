import { TICK_HZ } from '../../types.ts'
import { atan2, cos, sin } from '../angles.ts'
import type { Action, Belief } from '../model.ts'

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
