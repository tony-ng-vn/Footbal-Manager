import { OFFSET } from '../possession.ts'
import { sin, cos, atan2 } from './angles.ts'
import { TICK_HZ } from '../types.ts'
import { DT, RADIUS } from '../physics/types.ts'
import { approachTime, copyIntent, contactDistance, running, windup, field as small, type Pitch, type Direction, type Belief, type Brain, type Intent, type Point, type Runner, type Support } from './model.ts'
import { attacks } from './rules/boundary.ts'
import { arrival, danger, meetingPoint, passSwing, passTime, receptionTime } from './perception/reach.ts'
import { readLine } from './perception/line.ts'
import { makeRunReader, runMemory } from './perception/runs.ts'
import { makeSensor, projectRun, roll, type SensorMemory } from './perception/sight.ts'
import { behindBall, continuous, cushion, reachable, strikeLine, strikeReach } from './continuous.ts'
import { turn, type Attention, type GazeMemory } from './perception/gaze.ts'

type Ball = NonNullable<Belief['ball']>
type Seen = Belief['others'][number]
type Kick = { action: 'shoot' | 'carry' | 'pass', aim: Point, swing: number, reason: string }
// At the onset of a swing, the player can keep moving without powering the
// boot yet. Reconsidering also drops the old aim for the next observation.
export type Release = (view: Belief, plan: Intent) => 'go' | 'delay' | 'reconsider'
type Memory = {
  sensor: SensorMemory
  gaze?: GazeMemory
  runs: ReturnType<typeof runMemory>
  scan?: { facing: number, turned: number }
  commitment?: { kick: Kick, chosenAt?: number, end: number, from: Point, restart: boolean, swinging: boolean, swungAt?: number }
  requesting?: boolean
  restartTaker?: { id: string, away: boolean }
}

export function playerMemory(): Memory {
  return { sensor: { runners: new Map() }, runs: runMemory() }
}

export type Choices = {
  // Evaluate options from a private belief. Preferences change the ranking, never the contact.
  value?: (belief: Belief, option: Kick, facts: {
    base: number, metres: number, arrival: Point, seconds: number, receiver?: Seen
  }) => number
  contest?: (belief: Belief, runner: Runner) => boolean
  closeDown?: (belief: Belief) => Intent | undefined
  search?: (belief: Belief) => Intent
  restartSetup?: number // seconds to commit to the final approach at a dead ball
  timedRoutes?: boolean // compare visible challengers with a ground pass or a running touch
  offside?: boolean // consider the sighted line when choosing an outlet
  estimateTouches?: boolean // infer who can play again from personal evidence
  lead?: number // multiplier for projected run time
}
type Options = Choices & {
  observe?: (belief: Belief) => void, adapt?: boolean, release?: Release
  pitch?: Pitch, homeDirection?: Direction, peripheral?: number, attention?: Attention
  // These objects can outlive this decision. Keep only detached values in memory.
  record?: (belief: Belief, intent: Intent) => void
}
// Requested boot speed (m/s), never the speed of the resulting ball.
const shortTouch = 2.7, openTouch = 4
const finishDistance = .48 // metres from the ball when stepping into a strike
const plantDistance = .96
const approachDistance = 2.2 // metres to the ball when the final approach can begin
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const angle = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
const wrap = (a: number) => atan2(sin(a), cos(a))
const shift = (a: Point, direction: number, metres: number) =>
  ({ x: a.x + metres * cos(direction), y: a.y + metres * sin(direction) })
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))
const inside = (p: Point, field: Pitch, margin = .8) =>
  ({ x: clamp(p.x, field.length / 2 - margin), y: clamp(p.y, field.width / 2 - margin) })

// Face a rolling ball early. Close to contact, rotate to put the boot
// on its path, accounting for the last fraction of a step sideways.
function receiveFacing(self: Runner, ball: Ball, speed: number, course: number) {
  const ux = ball.vx / speed, uy = ball.vy / speed
  const dx = self.x - ball.x, dy = self.y - ball.y
  const remaining = receptionTime(self, ball, speed)
  if (remaining >= .5) return course + Math.PI
  const across = dy * ux - dx * uy
  const drift = (self.vy * ux - self.vx * uy) * Math.min(.1, remaining)
  const lateral = across + drift
  const turn = atan2(lateral, Math.sqrt(Math.max(0, OFFSET * OFFSET - lateral * lateral)))
  // Blend from half a second out. This is a request, still subject to
  // the same turn limit and physical contact test as any other movement.
  return course + Math.PI + clamp(turn, 1.2) * Math.min(1, 1.5 - remaining * 3)
}

// Fraction of a sighted path still in play on one field axis.
function toLine(start: number, end: number, limit: number) {
  if (Math.abs(end) <= limit) return 1
  if (Math.abs(start) >= limit) return 0
  return (Math.sign(end) * limit - start) / (end - start)
}

// Look ahead in 150 ms samples for just over two seconds.
const pursuitInterval = .15
const pursuitSteps = 14
export const pursuitSeconds = pursuitInterval * pursuitSteps

const inPlay = (p: Point, field: Pitch) =>
  Math.abs(p.x) <= field.length / 2 && Math.abs(p.y) <= field.width / 2

// Reaching a future point early does not win the ball until it arrives.
// Refine a reachable interval to a single physical step for race priority.
// Keep the reachable plant target. Moving it back to the first instant
// of boot reach asks the runner to keep stepping into the incoming pass.
function meeting(p: Runner, ball: Ball, field: Pitch, low: number, high: number, point?: Point) {
  while (high - low > DT) {
    const mid = (low + high) / 2
    const at = roll(ball, mid)
    if (!inPlay(at, field)) high = mid
    else if (arrival(p, at) <= mid) {
      high = mid
      point ??= at
    } else low = mid
  }
  if (point) return { point, time: high, exitsFirst: false }
}

export function intercept(p: Runner, ball: Ball, field: Pitch, timed = true) {
  // A fast pass may come and go between two samples. Also test the
  // closest crossing of the runner's position on that short segment.
  let along = timed ? (p.x - ball.x) * ball.vx + (p.y - ball.y) * ball.vy : 0
  for (let step = 0; ; step++) {
    const t = step * pursuitInterval
    const point = roll(ball, t)
    if (along > 0 && step) {
      const left = (p.x - point.x) * ball.vx + (p.y - point.y) * ball.vy
      if (left < 0) {
        const mid = t - pursuitInterval + pursuitInterval * along / (along - left)
        const at = roll(ball, mid)
        if (inPlay(at, field) && arrival(p, at) <= mid) {
          const plant = inPlay(point, field) && arrival(p, point) <= t ? point : at
          return meeting(p, ball, field, t - pursuitInterval, mid, plant)!
        }
      }
      along = left
    }
    if (!inPlay(point, field)) {
      // Anticipate where the rolling path meets the first line. The body
      // still has to brake and the officials still decide when it goes out.
      const part = Math.min(toLine(ball.x, point.x, field.length / 2), toLine(ball.y, point.y, field.width / 2))
      const end = inside({ x: ball.x + part * (point.x - ball.x), y: ball.y + part * (point.y - ball.y) }, field, 0)
      const time = arrival(p, end)
      if (timed && !step) return { point: end, time, exitsFirst: true }
      if (timed && time <= t) return meeting(p, ball, field, t - pursuitInterval, t) ??
        { point: end, time, exitsFirst: true }
      return { point: end, time, exitsFirst: time > t }
    }
    const time = arrival(p, point)
    if (timed && step && time <= t) return meeting(p, ball, field, t - pursuitInterval, t, point)!
    if (time <= t || step === pursuitSteps || (!point.vx && !point.vy)) return { point, time, exitsFirst: false }
  }
}

// The fastest point to win a race need not be the best place to control
// the ball. Project the path towards a foot planted here. The constant
// speed estimate and a slowing roll leave room to step towards the pass.
function settle({ self, others }: Belief, ball: Ball, field: Pitch, speed: number) {
  if (self.keeper || ball.age) return
  const seconds = receptionTime({ ...self, vx: 0, vy: 0 }, ball, speed)
  if (seconds > pursuitSeconds) return
  const point = roll(ball, seconds)
  if (Math.abs(point.x) >= field.length / 2 || Math.abs(point.y) >= field.width / 2 ||
      arrival(self, point) > seconds) return
  let checked = false
  for (const p of others) {
    if (p.team === self.team) continue
    if (p.age <= approachTime) checked = true
    // Leave one braking interval for the next movement, allowing for
    // the time in which a remembered opponent could have changed pace.
    if (arrival(p, point) <= seconds + approachTime + p.age) return
  }
  return checked ? point : undefined
}

// A lower bound for the body to arrive behind the ball and the boot
// to wind up. The two can overlap. The motor still decides both.
function releaseTime(self: Runner, ball: Point, kick: Kick) {
  const facing = angle(ball, kick.aim)
  if (continuous.on) {
    // Beyond the range of the hips the ball needs a setting touch first.
    const turn = Math.abs(wrap(facing - angle(self, ball)))
    const set = turn > strikeReach ? .2 + .45 * (turn - strikeReach) : 0
    const travel = Math.max(0, distance(self, ball) - .5) / 3
    return kick.action === 'carry' ? travel + .15 * turn : travel + set + windup(kick.swing)
  }
  const plant = shift(ball, facing, -OFFSET - contactDistance)
  const turn = Math.abs(wrap(self.facing - facing)) / running.turn
  return Math.max(arrival(self, plant, 0), turn + windup(kick.swing))
}

function chooseKick(belief: Belief, ball: Ball, options: Options, runs?: ReadonlyMap<string, number>): Kick {
  const { self, others, restart } = belief
  const { pitch: field = small, homeDirection } = options
  const direction = attacks(self.team, homeDirection)
  const goal = { x: direction * field.length / 2, y: 0 }
  const range = distance(ball, goal)
  const rivals = others.filter(p => p.team !== self.team)
  const pressure = Math.max(0, ...rivals.map(p => 1 - distance(ball, p) / 3 - p.age))
  const approach = angle(self, ball)
  let best: Kick | undefined
  let value = -Infinity
  function consider(kick: Kick, base: number, pace: number, receiver?: Seen) {
    // There is no live challenge while turning at a dead ball.
    // The motor still has to get all the way round to the chosen side.
    const delay = options.timedRoutes && !restart ? releaseTime(self, ball, kick) : 0
    const start = delay ? roll(ball, delay) : ball
    const defenders = delay ? rivals.map(p => projectRun(p, delay, p.age)) : rivals
    const receiverAtKick = receiver && delay ? projectRun(receiver, delay, receiver.age) : receiver
    const runner = options.timedRoutes && (receiverAtKick ?? (kick.action === 'carry' ? self : undefined))
    const end = runner ? meetingPoint(start, kick.aim, kick.swing, runner) : kick.aim
    const risk = danger(defenders, start, end, pace, runner ? kick.swing : undefined)
    const metres = distance(ball, kick.aim)
    const benefit = options.value?.(belief, kick, {
      base, metres, arrival: end, seconds: runner ? passTime(distance(start, end), kick.swing) : metres / pace, receiver
    }) ?? base
    // Price preparation once instead of adding a second penalty for turning.
    // A half second lost to the approach costs roughly one open short pass.
    const cost = restart ? 0 : options.timedRoutes ? 2 * delay : .55 * Math.abs(wrap(angle(ball, kick.aim) - approach))
    const utility = benefit - cost - 5 * risk
    if (utility > value) { best = kick; value = utility }
  }
  // A carry requires a second touch. After a restart that touch belongs
  // to someone else, so retaining the ball requires finding an outlet.
  if (!restart) {
    const forward = angle(ball, goal)
    const turns = [0, -.65, .65, -1.3, 1.3]
    // A short touch need not point at goal. Include the line we can
    // already play without stepping around a contested ball.
    if (options.timedRoutes) turns.push(wrap(approach - forward))
    for (const turn of turns) {
      const facing = forward + turn
      const short = inside(shift(ball, facing, 2.6), field)
      // Compare all carries on the same first strides. Push farther only
      // where we can reach the following touch ahead of a sighted rival.
      const gain = range - distance(short, goal)
      let aim = short, swing = shortTouch
      if (options.timedRoutes) {
        // Test about a second's running room and allow a step (.35 s)
        // for recovery. A line too close to stop at rules out a long touch.
        const beyond = shift(ball, facing, 4.5)
        const mine = arrival(self, beyond)
        const space = Math.min(...rivals.map(p => arrival(p, beyond) + .5 * p.age)) - mine
        if (space > .35 && distance(beyond, inside(beyond, field)) === 0) {
          aim = beyond
          swing = openTouch
        }
      }
      const reason = swing === shortTouch ? 'Take a short touch into space.'
        : 'Push ahead with time to reach the next touch.'
      consider({ action: 'carry', aim, swing, reason }, .7 + .9 * gain - 1.6 * pressure, 3)
    }
  }
  const needOutlet = restart ? 1 : pressure
  const line = options.offside ? readLine(belief, direction) : undefined
  for (const mate of others) {
    if (mate.team !== self.team || mate.age > .6) continue
    // Judge the runner now. Leading an onside runner beyond the line is fine.
    if (line !== undefined && direction * mate.x > line) continue
    const d = distance(ball, mate)
    if (d < 2) continue
    const lead = Math.min(.75, d / 9) * (options.lead ?? 1) * (runs?.get(mate.id) ?? 1) / (1 + mate.age * 3)
    const aim = inside({ x: mate.x + lead * mate.vx, y: mate.y + lead * mate.vy }, field)
    const gain = range - distance(aim, goal)
    const progress = restart ? Math.max(0, gain) : gain
    consider({ action: 'pass', aim, swing: passSwing(d),
      reason: `Lead ${mate.id} by ${lead.toFixed(2)} s, last seen ${mate.age.toFixed(2)} s ago.` },
    .9 + .7 * progress - .04 * d + 2 * needOutlet - 2 * mate.age, 7, mate)
  }
  // The opening narrows to nothing along the goal line, including corners.
  const opening = Math.abs(goal.x - ball.x) / (range || 1)
  if (opening > .15) {
    // Allow for the radius and about .10 radians of directional error
    // (95th percentile over stationary and rolling ground-shot trials).
    // The same angle needs a wider margin at range and from the side.
    const corner = options.timedRoutes
      ? Math.max(0, field.goalWidth / 2 - RADIUS - .10 * range / opening)
      : .28 * field.goalWidth
    const targets = !corner ? [0] : options.timedRoutes
      ? [0, -corner / 2, corner / 2, -corner, corner] : [0, -corner, corner]
    for (const y of targets) {
      const aim = { x: goal.x, y }
      // The margin already accounts for accuracy in the full match.
      const bias = options.timedRoutes ? 0 : .25 * Math.abs(y)
      consider({ action: 'shoot', aim, swing: 12, reason: `Shoot through the gap from ${range.toFixed(1)} m.` },
        10.8 - .6 * range - bias - 5 * (1 - opening), 12)
    }
  }
  // No recent outlet and no angle to shoot. Get the ball back in play.
  return best ?? { action: 'pass', aim: inside(ball, field, 3), swing: 4,
    reason: 'No clear target. Play infield and offer support.' }
}

// Look one decision plus the preparation of a short swing ahead.
// A full stride can run the foot continuously into a slowing ball.
function follow(ball: Ball, facing: number, swing: number) {
  return shift(roll(ball, 1 / TICK_HZ + windup(swing)), facing, -finishDistance)
}

function approach(self: Runner, ball: Ball, kick: Kick, needRunUp: boolean, movingTouch = false): Intent {
  const bearing = angle(self, ball)
  const facing = angle(ball, kick.aim)
  const turn = wrap(facing - bearing)
  const d = distance(self, ball)
  // Run around the ball when the straight route would make contact from
  // the wrong side. Approach the last few centimetres along the swing line.
  const around = Math.abs(turn) > 1 && d < 2
  const across = Math.abs(d * sin(turn))
  const linedUp = !around && Math.abs(turn) < .5 && across < .2
  // The motor closes on its target over approachTime. Allow for that
  // much roll even when stepping sideways into the line of the kick.
  // The swing still needs the current ball and a live, aligned approach.
  const mark = movingTouch && !ball.age ? roll(ball, approachTime) : ball
  const finish = movingTouch && kick.action === 'carry' ? OFFSET : finishDistance
  const target = around ? shift(ball, bearing + clamp(turn, .9), -.94)
    : shift(mark, facing, linedUp ? -finish : -.84)
  if (ball.age || !linedUp || d > approachDistance) {
    return { action: 'chase', target, swing: 0, aim: kick.aim, facing: around || ball.age ? bearing : facing,
      reason: ball.age ? `Recover sight of the ball, last seen ${ball.age.toFixed(2)} s ago.`
        : `Get behind the ball to ${kick.action}.` }
  }
  if (needRunUp) {
    // A dead ball gives us time to back up. Account for momentum while
    // planting and accelerating the boot, including a run past the spot.
    const closing = self.vx * cos(bearing) + self.vy * sin(bearing)
    const prepare = windup(kick.swing)
    if (d < .78 + Math.max(0, closing) * prepare || Math.abs(wrap(self.facing - facing)) > .2 || across > .09) {
      return { action: 'chase', target: shift(ball, facing, -plantDistance), facing, aim: kick.aim, swing: 0,
        reason: 'Leave room to plant and swing through the restart.' }
    }
  }
  if (movingTouch && kick.action !== 'carry') {
    // Aim the centre of the boot just behind the ball along the intended
    // line. Allow for relative motion halfway through this decision interval.
    // Only the requested facing changes. The motor still has to turn and plant.
    const dt = .5 / TICK_HZ
    const centre = shift(ball, facing, -contactDistance)
    const bootHeading = atan2(centre.y - self.y + (ball.vy - self.vy) * dt,
      centre.x - self.x + (ball.vx - self.vx) * dt)
    const correction = clamp(wrap(bootHeading - facing), running.turn / TICK_HZ)
    return { ...kick, facing: facing + correction, target }
  }
  // Start preparation before reaching the ball. The motor and contact sweep
  // decide whether the player actually gets a foot through it.
  return { ...kick, facing, target }
}

// Where will the ball come within reach if we both keep moving?
function nextContact(self: Runner, ball: Ball) {
  let last = Infinity
  for (let t = 0; t <= .4; t += .025) {
    const at = roll(ball, t)
    const d = Math.hypot(at.x - self.x - self.vx * t, at.y - self.y - self.vy * t)
    if (d <= .5 && (d < last || t === 0)) return { at, t }
    last = d
  }
}

// Meeting the ball at the first possible instant can mean running away
// from the way out. Compare later points on its path, and charge for the
// change of velocity needed to leave. A rival who could arrive rules one out.
function meetOnTheWay(belief: Belief, ball: Ball, first: { point: Point, time: number }, aim: Point, leave: number, field: Pitch) {
  const { self, others } = belief
  let best = first, value = Infinity
  for (let wait = 0; wait <= 1.2; wait += .1) {
    const time = first.time + wait
    const point = wait ? roll(ball, time) : first.point
    if (wait && (!inPlay(point, field) || others.some(p => p.team !== self.team && arrival(p, point) - .5 * p.age < time + .45))) break
    const out = angle(point, aim)
    const x = point.x - .34 * cos(out) - self.x, y = point.y - .34 * sin(out) - self.y
    const t = Math.max(.2, time)
    // Velocity on arrival of a run that changes speed evenly.
    const vx = 2 * x / t - self.vx, vy = 2 * y / t - self.vy
    const change = Math.hypot(leave * cos(out) - vx, leave * sin(out) - vy)
    const forced = Math.hypot(vx - self.vx, vy - self.vy) / t
    const cost = time + .8 * change / running.acceleration + .1 * Math.max(0, forced - running.acceleration)
      + distance(point, aim) / 6
    if (cost < value - 1e-9) { best = { point, time }; value = cost }
  }
  return best
}

const settingTouch = 1.7 // m/s
// Choose the way out before the ball arrives, meet it on the move and
// play it into that space. The same steps handle a first touch, a dribble
// and the setting touch before a pass.
function flow(belief: Belief, ball: Ball, kick: Kick, meet: { point: Point, time: number }, field: Pitch): Intent {
  const { self } = belief
  const speed = Math.hypot(ball.vx, ball.vy), pace = Math.hypot(self.vx, self.vy)
  const contact = ball.age ? undefined : nextContact(self, ball)
  const near = distance(self, ball) < 1.3 || !!contact
  if (!near) meet = meetOnTheWay(belief, ball, meet, kick.aim, kick.action === 'carry' ? 3.4 : 1.8, field)
  const point = near ? contact?.at ?? roll(ball, .3) : meet.point
  const bearing = angle(self, ball)
  const wanted = angle(point, kick.aim)
  const open = kick.action === 'carry' && kick.swing > shortTouch
  // A foot can guide the ball about a right angle around the body. A
  // longer turn takes another touch as the body comes round.
  const from = near ? bearing : angle(self, point)
  const out = from + clamp(wrap(wanted - from), 1.6)
  const ux = cos(out), uy = sin(out)
  const leave = kick.action === 'carry' ? (open ? 4.8 : 3.4) : 1.8
  const push = kick.action === 'carry' ? Math.max(open ? 3 : 2.2, Math.min(leave, pace + (open ? .6 : .2)) + (open ? 1.5 : .8)) : settingTouch
  const incoming = !near && speed > 1.5 && -(cos(bearing) * ball.vx + sin(bearing) * ball.vy) > .3 * speed
  const toBall = incoming ? atan2(-ball.vy, -ball.vx) : bearing
  // Open the hips between the ball and the way out, more so close to contact.
  const share = near ? .75 : meet.time < .6 ? .6 : .35
  const facing = toBall + clamp(wrap(out - toBall) * share, 1.5)
  // Pass the ball on the side we are leaving from, a short step behind it.
  const target = inside({ x: point.x - .34 * ux, y: point.y - .34 * uy }, field, 0)
  const exit = { x: ux * leave, y: uy * leave }
  const intent: Intent = { action: incoming ? 'receive' : near ? kick.action === 'shoot' ? 'pass' : kick.action : 'chase',
    aim: kick.aim, facing, target, exit, swing: 0, reason: near ? `Play the ball on the move to ${kick.action}.`
      : `Meet the ball and leave to ${kick.action}, about ${meet.time.toFixed(1)} s away.` }
  if (contact && !belief.recovering) {
    const { at } = contact
    // Hold the foot in the path of the ball, not behind it.
    const rx = ball.vx - self.vx, ry = ball.vy - self.vy, r = Math.hypot(rx, ry)
    const ahead = r > .5 ? .12 / r : 0
    intent.foot = { x: at.x + rx * ahead, y: at.y + ry * ahead }
    intent.surface = cushion(at, { x: ux * push, y: uy * push })
  }
  return intent
}

// Strike from wherever the hips and the planted leg can reach the ball.
function strikeThrough(belief: Belief, ball: Ball, kick: Kick, elapsed: number | undefined): Intent | undefined {
  const { self } = belief
  const wait = windup(kick.swing)
  const left = elapsed === undefined ? wait : Math.max(0, wait - elapsed)
  const at = roll(ball, Math.max(.02, left))
  const line = strikeLine(at, angle(at, kick.aim), kick.swing)
  const body = { ...self, x: self.x + self.vx * left, y: self.y + self.vy * left }
  const turn = wrap(line - self.facing)
  const turned = Math.max(0, Math.abs(turn) - running.turn * .6 * left)
  const plant = behindBall(at, line)
  if (turned > strikeReach - .1 || !reachable(body, plant) || Math.hypot(ball.vx - self.vx, ball.vy - self.vy) > 4.5) return
  const swung = left <= 1 / TICK_HZ
  return { ...kick, line, facing: line - clamp(turn, .35), foot: behindBall(at, line, swung ? -.05 : .28),
    target: { x: at.x - .4 * cos(line), y: at.y - .4 * sin(line) }, exit: { x: 1.6 * cos(line), y: 1.6 * sin(line) } }
}

export function makeBrain(support: Support, options: Options = {}) {
  const { observe, adapt = true, release, pitch: field = small, contest, attention } = options
  return (memory = playerMemory()): ReturnType<Brain> => {
    const gaze = attention ? (memory.gaze ??= {}) : undefined
    const look = makeSensor(memory.sensor, options.peripheral, gaze)
    const readRuns = adapt ? makeRunReader(memory.runs) : undefined
    let { scan, commitment, requesting } = memory
    function play(belief: Belief, ball: Ball, me: ReturnType<typeof intercept>, runs?: ReadonlyMap<string, number>): Intent {
      const { self, tick, justTouched } = belief
      const pressure = justTouched ? undefined : options.closeDown?.(belief)
      if (pressure) {
        commitment = undefined
        return pressure
      }
      const d = distance(self, ball), speed = Math.hypot(ball.vx, ball.vy)
      const swinging = commitment?.swungAt !== undefined
      if (!commitment || commitment.restart || tick >= commitment.end) {
        // Judge the options from where we expect to play the ball.
        const there = d > 1.3 ? { ...ball, ...me.point, vx: 0, vy: 0 } : ball
        const seat = d > 1.3 ? { ...self, x: there.x + .4 * cos(self.facing + Math.PI), y: there.y + .4 * sin(self.facing + Math.PI) } : self
        const kick = chooseKick({ ...belief, self: seat }, there, options, runs)
        commitment = { kick, from: { x: ball.x, y: ball.y }, chosenAt: tick, restart: false, swinging: false,
          end: tick + Math.ceil((d > 1.3 && speed > 1.5 ? .25 : .45) * TICK_HZ) }
      }
      const { kick } = commitment
      if (kick.action !== 'carry' && d < 1.6 && !belief.recovering) {
        const strike = strikeThrough(belief, ball, kick, swinging ? (tick - commitment.swungAt!) / TICK_HZ : undefined)
        if (strike) {
          commitment.swungAt ??= tick
          commitment.end = Math.max(commitment.end, commitment.swungAt + Math.ceil((windup(kick.swing) + .2) * TICK_HZ))
          return strike
        }
        commitment.swungAt = undefined
      }
      if (swinging && belief.recovering) commitment.end = tick
      return flow(belief, ball, kick, me, field)
    }
    function decide(belief: Belief): Intent {
      const { self, others, ball, restart, tick } = belief
      const runs = readRuns?.(belief)
      if (commitment && commitment.restart !== !!restart) commitment = undefined
      if (!ball) {
        if (options.search) return options.search(belief)
        const facing = self.facing + Math.PI / 2
        return { action: 'scan', facing, target: inside(shift(self, facing, 1), field), swing: 0,
          reason: 'Turn and step clear to find the ball.' }
      }
      const bearing = angle(self, ball)
      if (!restart) scan = undefined
      if (restart) {
        if (restart.taker !== self.id) return support(belief)
        // Use the dead ball to look for teammates. A full turn is enough
        // even if every outlet is hidden. Players can still choose to shoot.
        scan ??= { facing: self.facing, turned: 0 }
        scan.turned += wrap(self.facing - scan.facing)
        scan.facing = self.facing
        if (!commitment && scan.turned < 2 * Math.PI &&
            !others.some(p => p.team === self.team && p.age < .6)) {
          return { action: 'scan', target: { x: self.x, y: self.y }, facing: self.facing + Math.PI / 2, swing: 0,
            reason: 'Check over my shoulder for a teammate before restarting.' }
        }
      } else {
        // A restart taker must make space until somebody else plays the ball.
        if (self.id === belief.restrictedPlayer) return support(belief)
        if (contest && !contest(belief, self)) return support(belief)
        const me = intercept(self, ball, field, !!options.timedRoutes)
        // The ball is already on my foot. Do not leave it to a teammate.
        const mine = continuous.on && !ball.age && (!!nextContact(self, ball) ||
          (belief.justTouched && distance(self, ball) < 2.2) || commitment?.swungAt !== undefined)
        if (mine) return play(belief, ball, me, runs)
        // A runner already committed to the ball only hands over to a
        // clearly better placed teammate, about one step (.35 s).
        const claim = continuous.on && commitment && !commitment.restart ? .35 : 0
        for (const p of others) {
          if (p.team !== self.team || p.id === belief.restrictedPlayer) continue
          if (contest && !contest(belief, p)) continue
          const time = intercept(p, ball, field, !!options.timedRoutes).time + .5 * p.age
          // A teammate running with the ball keeps it, even when I could
          // nip in a moment sooner. A claim is for a ball nobody has yet.
          const held = continuous.on && distance(p, ball) < 2.2 && distance(p, ball) < distance(self, ball)
          const margin = held ? -.3 : claim
          if (time < me.time - margin || (time === me.time && p.id < self.id)) {
            if (continuous.on) commitment = undefined
            return support(belief)
          }
        }
        const speed = Math.hypot(ball.vx, ball.vy)
        const d = distance(self, ball)
        if (continuous.on && !ball.age) return play(belief, ball, me, runs)
        if (belief.justTouched && speed > 1.5 && d < 1.1) {
          if (options.timedRoutes && !ball.age && commitment?.kick.action === 'carry' &&
              speed < running.speed && ball.vx * cos(bearing) + ball.vy * sin(bearing) > .5 * speed)
            return { action: 'chase', facing: bearing, target: follow(ball, bearing, commitment.kick.swing), swing: 0,
              reason: 'Follow the short touch while recovering my foot.' }
          return { action: 'hold', facing: bearing, target: { x: self.x, y: self.y }, swing: 0,
            reason: 'Recover balance after contact.' }
        }
        const pressure = options.closeDown?.(belief)
        if (pressure) {
          commitment = undefined
          return pressure
        }
        const incoming = -(cos(bearing) * ball.vx + sin(bearing) * ball.vy)
        if (speed > 1.5 && incoming > .5 * speed) {
          const course = atan2(ball.vy, ball.vx)
          const room = options.timedRoutes && !me.exitsFirst ? settle(belief, ball, field, speed) : undefined
          return { action: 'receive', facing: receiveFacing(self, ball, speed, course),
            target: inside(shift(room ?? me.point, course, .5), field, 0), swing: 0,
            reason: room ? 'Let the ball come closer before the nearest opponent can challenge.'
              : `Line up my foot with the incoming ball, about ${me.time.toFixed(1)} s away.` }
        }
        if (d > 2.4 || speed > 3) {
          return { action: 'chase', facing: bearing, target: shift(me.point, angle(self, me.point), -.5), swing: 0,
            reason: ball.age ? `Follow the ball last seen ${ball.age.toFixed(2)} s ago.`
              : 'I can reach the projected path first.' }
        }
      }
      if (!commitment || tick >= commitment.end || distance(ball, commitment.from) > .7) {
        // The previous contact spent this swing. A new request cannot
        // push through it. Make room and release the leg until it is ready.
        if (belief.recovering) {
          return { action: 'hold', facing: bearing, target: shift(ball, bearing, -plantDistance), swing: 0,
            reason: 'Bring my foot back before another strike.' }
        }
        const kick = chooseKick(belief, ball, options, runs)
        // Reconsider while waiting or walking up. Once close enough to
        // circle the stationary ball, allow time to plant on the chosen
        // side. This expires even if positioning or contact fails.
        const preparing = restart && !restart.waiting && distance(self, ball) <= approachDistance
        // A turn to the other side of a live ball can take longer than a
        // swing. Allow the body to reach the chosen plant before comparing
        // routes again. A moving ball still invalidates this approach.
        const plant = shift(ball, angle(ball, kick.aim), -plantDistance)
        const setup = options.timedRoutes && !restart ? arrival(self, plant, 0) : 0
        const seconds = preparing ? options.restartSetup ?? .35 : .35 + setup
        commitment = { kick, from: { x: ball.x, y: ball.y }, end: tick + Math.ceil(seconds * TICK_HZ), restart: !!restart, swinging: false }
        if (options.timedRoutes) commitment.chosenAt = tick
      }
      if (restart?.waiting) {
        commitment.swinging = false
        // Waiting delays execution, but the taker has already chosen a destination.
        const { aim } = commitment.kick
        const facing = angle(ball, aim)
        return { action: 'hold', aim, facing, target: shift(ball, facing, -plantDistance), swing: 0,
          reason: restart.kind === 'kickoff' ? 'Get ready while the teams return to their halves.'
            : 'Wait for the opponents to give the restart enough space.' }
      }
      const intent = approach(self, ball, commitment.kick, !!restart && !commitment.swinging,
        options.timedRoutes && !restart)
      if (!commitment.swinging && intent.swing > 0 && (restart || options.timedRoutes)) {
        commitment.swinging = true
        // Reaching the plant can use the entire approach estimate. Allow
        // this first swing time to finish, once, while the ball stays put.
        const finish = restart ? .65 : approachTime + windup(intent.swing)
        const end = tick + Math.ceil(finish * TICK_HZ)
        commitment.end = restart ? end : Math.max(commitment.end, end)
      }
      return intent
    }
    return sight => {
      // Execute the previous request before sampling anything in this scene.
      if (gaze) turn(gaze, sight.self.facing, sight.tick)
      const belief = look(sight)
      if (options.estimateTouches) {
        // The public restart identifies its taker. A release is only an
        // estimate. Look for a fresh player within a boot's reach of the
        // observed ball, or feel a touch as a different player.
        const { restart, self, ball, others, justTouched } = belief
        const taker = memory.restartTaker
        if (restart) memory.restartTaker = { id: restart.taker, away: false }
        else if (taker) {
          // A taker can miss the other touch. After seeing the ball a
          // stride away and losing the sensation of the kick, feeling a
          // fresh touch with play continuing is evidence of a legal return.
          const felt = justTouched && (self.id !== taker.id || taker.away)
          const seen = ball?.age === 0 && others.some(p => p.age === 0 && p.id !== taker.id &&
            distance(p, ball) <= OFFSET + contactDistance)
          if (felt || seen) memory.restartTaker = undefined
          else if (self.id === taker.id && !justTouched && ball?.age === 0 &&
            distance(self, ball) > running.speed * approachTime) taker.away = true
        }
        belief.restrictedPlayer = restart ? undefined : memory.restartTaker?.id
      }
      let intent = decide(belief)
      // Keep the decision time even when the approach lasts several
      // observations. Sightings in the kick rationale belong to that time.
      if (commitment?.chosenAt !== undefined && intent.aim)
        intent.chosenAt = commitment.chosenAt
      // An unspent, cancelled swing can still power a strike. Its effect
      // cannot be attributed to a fresh choice between kicking and waiting.
      if (release && !requesting && !sight.bootSwing && !belief.restart && !belief.recovering && intent.swing > 0) {
        const choice = release(structuredClone(belief), structuredClone(intent))
        if (choice !== 'go') {
          if (choice === 'reconsider') commitment = undefined
          intent = { ...intent, action: 'hold', swing: 0, reason: choice === 'reconsider'
            ? 'Keep moving and look again before choosing a kick.' : 'Approach without starting the swing yet.' }
        }
      }
      requesting = intent.swing > 0
      memory.scan = scan
      memory.commitment = commitment
      memory.requesting = requesting
      if (attention && gaze) {
        const target = attention(belief, intent.action)
        if (target !== undefined && !Number.isFinite(target)) throw new RangeError('Invalid gaze bearing')
        gaze.target = target
      }
      if (observe) observe(structuredClone(belief))
      options.record?.(belief, copyIntent(intent))
      return intent
    }
  }
}
