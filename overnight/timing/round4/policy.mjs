// One forward running strike. The controller sees only delivered positions,
// their age, its gait and the requested anatomical side. Times here are relative.
import { roll } from '../../../src/small-match/perception/sight.ts'
import { DT, RADIUS } from '../../../src/physics/types.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { canStart, peak, referenceToe } from '../feet/feet.mjs'

const step = 1 / TICK_HZ
const drive = peak * DT
const action = (choice, reason, forecast = null) => ({ choice, reason, forecast })

export function timing(side) {
  const toe = referenceToe(side, drive)
  const sweep = (referenceToe(side, drive+DT).x - referenceToe(side, drive-DT).x) / (2*DT)
  let last, previousX, previousPhase
  return ({ self, sighting }) => {
    const pace = previousX === undefined ? self.vx : (self.x - previousX) / step
    const cadence = previousPhase === undefined ? self.cadence : ((self.phase - previousPhase + 1) % 1) / step
    previousX = self.x
    previousPhase = self.phase
    if (last) last.age += step
    if (!sighting) {
      if (last && last.age > .25) return action('decline', 'lost track')
      return action('wait', last ? 'no update' : 'no evidence')
    }
    const prior = last
    last = { ...sighting }
    if (!prior) return action('wait', 'one position')
    const dt = prior.age - last.age
    if (dt <= 0 || dt > .25) return action('wait', 'reacquire')
    const ball = { x: last.x, y: last.y, vx: (last.x - prior.x) / dt, vy: (last.y - prior.y) / dt }
    if (ball.vx >= 0) return action('decline', 'not approaching')
    const at = roll(ball, last.age + drive)
    const closing = pace - at.vx
    const reach = RADIUS + .055
    const aimX = self.x + pace * drive + toe.x + reach
    const offset = (at.x - aimX) / closing
    const due = drive + offset * closing / (closing + sweep)
    const meet = roll(ball, Math.max(0, last.age + due))
    const foot = referenceToe(side, Math.max(drive-step, Math.min(drive+step, due)))
    const ready = canStart(side, self)
    const forecast = { due, x: meet.x, y: meet.y, offset, laneError: meet.y - foot.y, pace,
      measured: [ball.vx, ball.vy], phase: (self.phase + cadence * due) % 1, ready }
    // The fitted toe travels faster than the root. The same clearance can
    // close within one drive interval even away from the nominal peak.
    const margin = step * (1 + sweep / closing)
    if (offset > margin) return action('wait', 'too soon', forecast)
    if (offset < -margin) return action('decline', 'too late', forecast)
    if (Math.hypot(forecast.laneError, RADIUS - foot.z) > reach) return action('decline', 'off line', forecast)
    if (!ready) return action('wait', 'out of phase', forecast)
    const next = { ...self, phase: (self.phase + self.cadence * step) % 1 }
    // Keep one extra decision of support after the expected meeting. A late
    // plant may pass the nominal check while its heel is already lifting.
    const nextSlip = (offset - step) * closing / (closing + sweep)
    const follow = { ...self, cadence, phase: (self.phase + cadence * (2*step + nextSlip)) % 1 }
    if (offset > step / 2 && canStart(side, next) && canStart(side, follow))
      return action('wait', 'nearer next step', forecast)
    return action('go', 'aligned', forecast)
  }
}
