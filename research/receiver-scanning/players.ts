import { OFFSET } from '../../src/possession.ts'
import { atan2, sin, cos } from '../../src/small-match/angles.ts'
import type { Intent, Point, Runner } from '../../src/small-match/model.ts'
import { makeSensor, roll } from '../../src/small-match/perception/sight.ts'
import { bearing, clip, gap, type Mind, type Motion } from './perception.ts'

export type Response = { step?: number, offset?: number, side?: -1 | 1 }
export type Lane = { origin: Point, course: number }
export const shift = (p: Point, a: number, d: number) => ({ x: p.x + d * cos(a), y: p.y + d * sin(a) })

function intent(target: Point, facing: number, action: Intent['action'], reason: string, swing = 0): Intent {
  return { target, facing, action, reason, swing }
}

// Move to the incoming line. Put the boot slightly on the pressure side
// to deflect into space. The shot and body sweeps determine the actual touch.
// The study can lock or reverse this adjustment without changing observations.
export function receive({ self, defender, ball }: Mind, home: Point, touched: boolean, response: Response, lane?: Lane): Intent {
  const here = { x: self.x, y: self.y }
  if (!ball) return intent(here, self.facing, 'hold', 'Lost sight of the pass.')
  const speed = Math.hypot(ball.vx, ball.vy)
  const dx = ball.x - self.x, dy = ball.y - self.y
  const incoming = speed > 1 && dx * ball.vx + dy * ball.vy < 0
  if (!touched && (incoming || gap(self, ball) > 2 && speed < 1)) {
    // Project the desired boot point onto the observed incoming line.
    const course = lane?.course ?? (incoming ? atan2(ball.vy, ball.vx) : bearing(ball, home))
    const ux = cos(course), uy = sin(course)
    const approach = response.step ?? 2.4
    const reference = shift(home, course, -OFFSET - approach)
    const from = lane?.origin ?? ball
    const across = lane || incoming ? clip((from.y - reference.y) * ux - (from.x - reference.x) * uy, 3) : 0
    const boot = { x: reference.x - uy * across, y: reference.y + ux * across }
    const lateral = defender ? (defender.y - boot.y) * ux - (defender.x - boot.x) * uy : 0
    const side = response.side ?? (defender ? clip(lateral / (.4 + defender.uncertainty * .35), 1) : 0)
    const offset = (response.offset ?? .025) * side
    boot.x -= uy * offset
    boot.y += ux * offset
    const facing = course + Math.PI
    return intent(shift(boot, facing, -OFFSET), facing, 'receive',
      offset ? 'Angle the touch away from pressure.' : 'Meet the line.')
  }
  const face = bearing(self, ball)
  const aim = roll(ball, Math.min(.25, gap(self, ball) / 6))
  return intent(shift(aim, face, -.55), face, 'chase', 'Keep the ball within reach.')
}

export type Press = { delay: number, space: number, shade: number, style: 'close' | 'cut' | 'follow' }

// The defender has a separate local sight history and no access to the
// receiver's gaze command, plan, or private memory.
export function marker(press: Press) {
  const observe = makeSensor()
  let reacted = Infinity
  return (tick: number, defender: Runner, receiver: Runner, passer: Runner, path: Motion): Intent => {
    const { self, ball, others } = observe({ tick, self: defender, others: [receiver, passer],
      ball: path, justTouched: false })
    const mark = others.find(p => p.id === receiver.id)
    const here = { x: self.x, y: self.y }
    if (!ball) return intent(here, self.facing + .7, 'scan', 'Find the ball.')
    const face = bearing(self, ball)
    if (Math.hypot(ball.vx, ball.vy) > 1 && reacted === Infinity) reacted = tick + press.delay
    if (tick < reacted) {
      const target = mark ? shift(shift(mark, bearing(mark, self), press.space), bearing(mark, ball), press.shade) : here
      return intent(target, face, 'cover', 'Keep marking distance.')
    }
    const speed = Math.hypot(ball.vx, ball.vy)
    const lead = speed ? clip(((self.x - ball.x) * ball.vx + (self.y - ball.y) * ball.vy) /
      (speed * speed), 1) : 0
    const offset = press.style === 'cut' ? -.17 : press.style === 'follow' ? .15 : 0
    const aim = roll(ball, Math.max(0, lead + offset))
    const angle = gap(self, ball) < 1.2 ? face : bearing(self, aim)
    return intent(shift(aim, angle, -.48), angle, 'press', 'Attack the projected lane.')
  }
}

export function pass(p: Runner, direction: number, speed: number, struck: boolean, pace: number, approach = direction): Intent {
  return struck ? intent({ x: p.x, y: p.y }, direction, 'hold', 'Recover after the kick.')
    : intent(shift(p, approach, pace / 4), direction, 'pass', 'Play a ground pass.', speed)
}
