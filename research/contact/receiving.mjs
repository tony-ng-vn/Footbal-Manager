// Test the last few steps into an incoming pass. Only a private observation
// and the player's current request are available. All distances are metres.
import { atan2, cos, sin } from '../../src/small-match/angles.ts'
import { approachTime, running } from '../../src/small-match/model.ts'
import { receptionTime } from '../../src/small-match/perception/reach.ts'
import { TICK_HZ } from '../../src/types.ts'

export function receiving(intent, { self,ball }, brake, taper) {
  if (!ball || intent.action!=='receive') return intent
  const speed = Math.hypot(ball.vx,ball.vy)
  if (!speed) return intent
  const seconds = receptionTime(self,ball,speed)
  const { target,facing } = intent
  let next = intent
  if (brake) {
    // The motor closes a short distance over approachTime. Cap the
    // approach speed to what it can brake, allowing one decision interval.
    // Leave the intended motion across the ball's path alone.
    const x = ball.vx/speed, y = ball.vy/speed
    const toward = (self.x-target.x)*x + (self.y-target.y)*y
    const budget = Math.max(0,seconds-1/TICK_HZ)
    const shift = Math.max(0,Math.min(.5,toward-approachTime*.8*running.acceleration*budget))
    if (shift) next = { ...next,target:{ x:target.x+shift*x, y:target.y+shift*y } }
  }
  if (taper && seconds*TICK_HZ<1) {
    const turn = facing-self.facing
    next = { ...next,facing:self.facing+seconds*TICK_HZ*atan2(sin(turn),cos(turn)) }
  }
  return next
}
