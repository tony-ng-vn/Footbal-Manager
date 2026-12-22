// Optional decision for one receiver and one delivery. Only detached private
// tracks, my own request and my residual swing are available here.
import { atan2, cos, sin } from '../../../src/small-match/angles.ts'
import { approachTime, contactDistance, type Belief, type Direction, type Intent, type Point, running, windup } from '../../../src/small-match/model.ts'
import { readLine } from '../../../src/small-match/perception/line.ts'
import { arrival, danger, meetingPoint, passSwing, passTime, receptionTime } from '../../../src/small-match/perception/reach.ts'
import { projectRun, roll } from '../../../src/small-match/perception/sight.ts'
import { attacks } from '../../../src/small-match/rules/boundary.ts'
import { OFFSET } from '../../../src/possession.ts'
import { impact } from '../../../src/physics/strike.ts'
import { DT, RADIUS } from '../../../src/physics/types.ts'
import { advance } from '../../../src/small-match/turf.ts'
import { TICK_HZ } from '../../../src/types.ts'

const angle = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
const distance = (a: Point, b: Point) => Math.hypot(b.y - a.y, b.x - a.x)
const wrap = (a: number) => atan2(sin(a), cos(a))

// A square strike still leaves tangential velocity. Approximate a rolling
// ball from sight, never the world's spin. Invert the ordinary impact map
// by correcting the error of a candidate normal in the ground plane.
const dry = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } } as const
function square(from: ReturnType<typeof roll>, aim: Point, swing: number, skid: boolean) {
  const want = angle(from, aim)
  let heading = want
  for (let i = 0; i < 4; i++) {
    const estimate = {
      position: { x: from.x, y: from.y, z: 0 },
      velocity: { x: from.vx, y: from.vy, z: 0 },
      spin: { x: -from.vy / RADIUS, y: from.vx / RADIUS, z: 0 }
    }
    const x = cos(heading), y = sin(heading)
    if (!impact(estimate, { x: swing*x, y: swing*y, z: 0 }, { x, y, z: 0 })) break
    if (skid) {
      const seconds = Math.min(1, passTime(distance(from, aim), swing))
      for (let t = 0; t < seconds; t += DT) advance(estimate, dry)
    }
    heading += wrap(want - (skid ? angle(from, estimate.position) : atan2(estimate.velocity.y, estimate.velocity.x)))
  }
  return heading
}

type Plan = { id: string, aim: Point, swing: number, facing: number, chosenAt: number }
type Reading = {
  tick: number, why: string, seconds?: number, returns?: number, visible?: number,
  safe?: number, aligned?: number, to?: string, age?: number, turn?: number, travel?: number,
  crossed?: number, sideways?: number
}
type Options = {
  home?: Direction, offside?: boolean, report?: (reading: Reading) => void, mode?: 'load' | 'skid'
  // Emit diagnostics without giving the chooser any knowledge of the passer.
  offer?: (id: string, reversed: boolean, reason: string) => void
}

export function prepare({ home = 1, offside, report, offer, mode = 'skid' }: Options = {}) {
  let plan: Plan | undefined, ended = false, loading = false
  return (view: Belief, usual: Intent, residual = 0): Intent | undefined => {
    if (ended) return
    const { ball, self, others, tick } = view
    const read: Reading = { tick, why: 'ordinary' }
    function decline(why: string) {
      if (plan) ended = true // cancel the request, never reset the physical swing
      report?.({ ...read, why, to: plan?.id })
      return undefined
    }
    if (usual.action !== 'receive' || view.restart || view.justTouched || view.recovering ||
        self.keeper || (!plan && residual)) return decline('ordinary')
    if (!ball || ball.age) return decline('unsighted')
    const speed = Math.hypot(ball.vx, ball.vy)
    if (!speed) return decline('still')
    const time = read.seconds = receptionTime(self, ball, speed)
    if (!plan && time > .6) return decline('early')
    const ux = ball.vx / speed, uy = ball.vy / speed
    const across = (p: Point) => (p.y - ball.y) * ux - (p.x - ball.x) * uy
    const from = roll(ball, time)
    const sign = attacks(self.team, home)
    const line = offside ? readLine({ ...view, ball: { ...from, age: 0 } }, sign) : undefined
    const rivals = others.filter(p => p.team !== self.team)
    if (rivals.some(p => arrival(p, from) <= time + .05)) return decline('contested')
    const defenders = rivals.map(p => projectRun(p, time, p.age))
    let best: Plan | undefined, cost = Infinity
    read.returns = read.visible = read.safe = read.aligned = read.crossed = 0
    for (const mate of others) {
      if (mate.team !== self.team || mate.age > .45 || (plan && mate.id !== plan.id)) continue
      const runner = projectRun(mate, time, mate.age)
      if (line !== undefined && runner.x * sign > line) continue
      const d = distance(from, runner)
      if (d < 2 || passTime(d, passSwing(d)) > 2) continue
      const projected = projectRun(mate, time + d / 9, mate.age)
      const aim = plan?.aim ?? { x: projected.x, y: projected.y }
      const swing = plan?.swing ?? passSwing(d)
      // A near reverse along the incoming lane remains available to the
      // ordinary controller. This decision tries a distinct passing lane.
      const reversed = cos(angle(from, aim) - atan2(ball.vy, ball.vx)) < -.94
      if (reversed) read.returns++
      else read.visible++
      const meeting = meetingPoint(from, aim, swing, runner)
      const risk = danger(defenders, from, meeting, 7, swing)
      if (risk >= .4) { offer?.(mate.id, reversed, 'unsafe'); continue }
      if (!reversed) read.safe++
      const facing = square(from, aim, swing, mode === 'skid')
      const turn = Math.abs(wrap(facing - self.facing))
      if (!plan && time < windup(swing) + Math.max(0, turn - .2) / running.turn) {
        offer?.(mate.id, reversed, 'late')
        continue
      }
      if (!reversed) read.aligned++
      const reach = OFFSET + contactDistance
      const plant = { x: from.x - reach * cos(facing), y: from.y - reach * sin(facing) }
      const travel = arrival(self, plant, 0)
      if (!plan && travel > time) { offer?.(mate.id, reversed, 'reach'); continue }
      // Budget a side step at the requested heading. A backward step
      // cannot be planned at forward sprint speed in this motor.
      const lateral = across(plant) - across(self)
      const forward = Math.sign(lateral) * (sin(facing) * ux - cos(facing) * uy)
      const pace = running.speed * (.5 + .5 * Math.max(0, forward))
      if (!plan && Math.abs(lateral) > pace * time) {
        if (!reversed) read.crossed++
        offer?.(mate.id, reversed, 'drift')
        continue
      }
      offer?.(mate.id, reversed, 'available')
      if (reversed) continue
      const delay = turn / running.turn + passTime(distance(from, meeting), swing) + mate.age + risk
      if (delay >= cost) continue
      cost = delay
      read.age = mate.age
      read.turn = turn
      read.travel = travel
      read.sideways = lateral / Math.max(.05, time)
      best = { id: mate.id, chosenAt: plan?.chosenAt ?? tick, aim, swing, facing }
    }
    if (!best) {
      if (read.crossed) return decline('drift')
      if (read.aligned) return decline('reach')
      if (read.safe) return decline('late')
      if (read.visible) return decline('unsafe')
      return decline(read.returns ? 'return' : 'noOutlet')
    }
    plan = best
    report?.({ ...read, why: 'pass', to: best.id })
    const { aim, facing, swing, chosenAt } = best
    // Preserve the requested motion along the incoming lane. Across it,
    // plan room for the turned front boot and the radius of contact.
    const reach = OFFSET + contactDistance
    const lateral = -reach * (sin(facing) * ux - cos(facing) * uy)
    const closing = Math.max(.5, speed - self.vx * ux - self.vy * uy)
    const remaining = time + reach * (1 + cos(facing) * ux + sin(facing) * uy) / closing
    const correct = (lateral - across(self)) * approachTime / Math.max(.05, remaining)
    const step = across(self) + correct - across(usual.target)
    const target = { x: usual.target.x - uy * step, y: usual.target.y + ux * step }
    // Face and step first. Loading late retains the option to withdraw
    // without a powered contact during wind-down.
    loading ||= time <= windup(swing) + 1 / TICK_HZ
    return { action: 'pass', aim, chosenAt, facing, swing: loading ? swing : 0, target,
      reason: 'Play first time to ' + best.id + '.' }
  }
}
