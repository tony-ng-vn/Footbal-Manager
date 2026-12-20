import type { Observation } from '../../../../src/possession.ts'
import { presets } from '../../../../src/physics/shot.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Intent } from '../arena.ts'

// Request an approach angle relative to the usual aim (radians), prepared
// swing speed (m/s), or a stop. Repeat the request each tick to sustain it.
export type Adjustment = { turn?: number, speed?: number, brake?: boolean }
const normal = presets['Ground pass'].speed

export function createMotor({ lagTicks = 2, slew = 10 } = {}) {
  if (!Number.isInteger(lagTicks) || lagTicks < 1 || !Number.isFinite(slew) || slew <= 0) {
    throw new RangeError('Expected a positive whole delay and a finite positive swing rate')
  }
  const pending: Adjustment[] = []
  let swing = normal, target = normal, steering = false
  return (seen: Observation, intent: Intent, request: Adjustment = {}): Intent => {
    const speed = request.speed ?? normal
    if (!(speed >= 7 && speed <= 11) || !Number.isFinite(request.turn ?? 0)) {
      throw new RangeError('Expected a swing from 7 to 11 m/s and a finite turn')
    }
    pending.push({ ...request })
    // Only time that has already elapsed can alter the prepared swing.
    const step = slew / TICK_HZ
    swing += Math.max(-step, Math.min(step, target - swing))
    if (pending.length <= lagTicks) return intent
    const command = pending.shift()!
    target = command.speed ?? normal
    if (intent.action !== 'pass') return intent

    let result: Intent = swing === normal ? intent : { ...intent, swing }
    const { self, position: ball } = seen
    // Once off the original line, a zero turn still requires steering back.
    // A never-steered approach preserves the original solver bit for bit.
    steering ||= !!command.turn
    if (steering) {
      // Approach from behind the new line. Keep looking at the ball while
      // moving. Only actual body and boot motion can redirect the contact.
      const aim = intent.facing + (command.turn ?? 0)
      const back = Math.hypot(ball.x - intent.target.x, ball.y - intent.target.y)
      result = { ...result, facing: Math.atan2(ball.y - self.y, ball.x - self.x),
        target: { x: ball.x - back * Math.cos(aim), y: ball.y - back * Math.sin(aim) } }
    }
    // Ask the body to brake. Momentum may still deliver the prepared kick.
    if (command.brake) return { ...result, target: { x: self.x, y: self.y } }
    return result
  }
}
