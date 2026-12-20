import { cos, sin } from '../../../src/small-match/angles.ts'
import type { Attention } from '../attention.ts'
import { bearing, gap, wrap, type Mind, type Track } from '../perception.ts'
import { choose, type Model } from '../policy.ts'

export const columns = ['range', 'speed', 'closing', 'timeToMeet', 'ballAge', 'ballUncertainty',
  'passerGap', 'rivalAge', 'rivalRange', 'rivalUncertainty', 'ownForward', 'yaw', 'ballBearing',
  'pressureSide', 'recentHere', 'recentOther']

// Only estimates enter features. Match beliefs need no fabricated raw sightings.
type Estimate = Omit<Track, 'seen'>
type Input = Pick<Mind, 'self' | 'gaze'> & {
  ball?: Estimate, passer?: Pick<Estimate, 'x' | 'y'>, defender?: Estimate
}

// Compare either side in a common frame. The two rows contain identical
// evidence when facing the ball with the defender hidden and no prior looks.
export function evidence(history = { left: 0, right: 0 }) {
  return ({ self, gaze, ball, passer, defender }: Input) => {
    const yaw = wrap(gaze - self.facing)
    const left = history.left = yaw < -.8 ? 8 : Math.max(0, history.left - 1)
    const right = history.right = yaw > .8 ? 8 : Math.max(0, history.right - 1)
    const x = cos(self.facing), y = sin(self.facing)
    const range = ball ? gap(ball, self) : -1
    const closing = ball && range > 0 ? ((self.vx - ball.vx) * (ball.x - self.x) +
      (self.vy - ball.vy) * (ball.y - self.y)) / range : 0
    const speed = ball ? Math.hypot(ball.vx, ball.vy) : -1
    const time = closing > 0 && speed > 1 ? range / closing : -1
    const direction = ball ? wrap(bearing(self, ball) - self.facing) : 0
    const side = defender ? x * (defender.y - self.y) - y * (defender.x - self.x) : 0
    const common = [range, speed, closing, time, ball?.age ?? -1, ball?.uncertainty ?? -1,
      passer && ball ? gap(passer, ball) : -1, defender?.age ?? -1, defender ? gap(defender, self) : -1,
      defender?.uncertainty ?? -1, x * self.vx + y * self.vy]
    return [[...common, -yaw, -direction, -side, left, right], [...common, yaw, direction, side, right, left]]
  }
}

export function attention(model: Model): Attention {
  const observe = evidence()
  return { decide: mind => choose(model, observe(mind)) }
}
