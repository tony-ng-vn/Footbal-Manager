import { TICK_HZ } from '../../types.ts'
import { angle, atan2, wrap } from '../angles.ts'
import { limit, type Action, type Belief } from '../model.ts'
import { viewCutoff } from './sight.ts'

// Return a world bearing for the next observation, or undefined to follow the torso.
export type Attention = (view: Belief, action: Action) => number | undefined
export type GazeMemory = { direction?: number, target?: number, tick?: number }

// Combined eye and head limits are relative to the moving torso.
const reach = 105 * Math.PI / 180
const step = 400 * Math.PI / 180 / TICK_HZ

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

export const trackBall: Attention = ({ ball, self }) =>
  ball && angle(self, ball)

// Preserve deliberate glances. Otherwise scan for the stalest teammate with one gaze step to spare.
export function lookAround(view: Belief, look: number | undefined, peripheral = 0) {
  const { self, ball, others } = view
  if (!ball) return look
  const toBall = angle(self, ball)
  if (look !== undefined && Math.abs(wrap(look - toBall)) > 1e-9) return look
  let stalest: Belief['others'][number] | undefined
  for (const p of others) if (p.team === self.team && p.age > (stalest?.age ?? 0)) stalest = p
  if (!stalest) return look
  const cutoff = limit(viewCutoff(peripheral, Math.hypot(self.vx, self.vy)), 1)
  const room = Math.max(0, atan2(Math.sqrt(1 - cutoff * cutoff), cutoff) - step)
  return toBall + limit(wrap(angle(self, stalest) - toBall), room)
}
