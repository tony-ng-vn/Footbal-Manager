import { estimateBall, type Sample } from './perception/ball.ts'
import { motor } from './movement.ts'
import { stepBall, stopsShort } from './rules/contact.ts'
import { substeps } from './engine.ts'
import { OFFSET } from '../possession.ts'
import { sin, cos, atan2 } from './angles.ts'
import { TICK_HZ } from '../types.ts'
import { DT, RADIUS, type Ball as PhysicalBall } from '../physics/types.ts'
import { approachTime, copyIntent, contactDistance, running, windup, field as small, type Boot, type Pitch, type Direction, type Belief, type Brain, type Intent, type Point, type Runner, type Support } from './model.ts'
import { attacks } from './rules/boundary.ts'
import { arrival, beyondReach, danger, deflection, meetingPoint, passDanger, passSwing, passTime, receptionTime } from './perception/reach.ts'
import { readLine } from './perception/line.ts'
import { makeRunReader, runMemory } from './perception/runs.ts'
import { makeSensor, projectRun, roll, type SensorMemory } from './perception/sight.ts'
import { lookAround, turn, type Attention, type GazeMemory } from './perception/gaze.ts'

type Ball = NonNullable<Belief['ball']>
type Seen = Belief['others'][number]
type Route = Point & { id: string, risk: number }
type Kick = { route?: Route, action: 'shoot' | 'carry' | 'pass', aim: Point, swing: number, reason: string }
// At the onset of a swing, the player can keep moving without powering the
// boot yet. Reconsidering also drops the old aim for the next observation.
export type Release = (view: Belief, plan: Intent) => 'go' | 'delay' | 'reconsider'
type Memory = {
  sensor: SensorMemory
  gaze?: GazeMemory
  runs: ReturnType<typeof runMemory>
  scan?: { facing: number, turned: number }
  commitment?: { kick: Kick, chosenAt?: number, end: number, from: Point, restart: boolean, swinging: boolean }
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
  placeContact?: boolean // with timed routes: meet the ball where it will leave along the aim
}
type Options = Choices & {
  observe?: (belief: Belief) => void, adapt?: boolean, release?: Release
  pitch?: Pitch, homeDirection?: Direction, peripheral?: number, attention?: Attention
  // Spend the spare width of the view cone on the teammate seen longest ago. Off by default.
  lookAround?: boolean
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
function meeting(p: Runner, ball: Ball, speed: number, field: Pitch, low: number, high: number, point?: Point) {
  while (high - low > DT) {
    const mid = (low + high) / 2
    const at = roll(ball, mid, speed)
    if (!inPlay(at, field)) high = mid
    else if (arrival(p, at) <= mid) {
      high = mid
      point ??= at
    } else low = mid
  }
  if (point) return { point, time: high, exitsFirst: false }
}

export function intercept(p: Runner, ball: Ball, field: Pitch, timed = true) {
  const speed = Math.hypot(ball.vx, ball.vy)
  // A velocity inferred from sightings can exceed the motor limit.
  const withinLimit = p.vx * p.vx + p.vy * p.vy <= running.speed * running.speed
  // A fast pass may come and go between two samples. Also test the
  // closest crossing of the runner's position on that short segment.
  let along = timed ? (p.x - ball.x) * ball.vx + (p.y - ball.y) * ball.vy : 0
  for (let step = 0; ; step++) {
    const t = step * pursuitInterval
    const point = roll(ball, t, speed)
    if (along > 0 && step) {
      const left = (p.x - point.x) * ball.vx + (p.y - point.y) * ball.vy
      if (left < 0) {
        const mid = t - pursuitInterval + pursuitInterval * along / (along - left)
        const at = roll(ball, mid, speed)
        if (inPlay(at, field) && arrival(p, at) <= mid) {
          const plant = inPlay(point, field) && arrival(p, point) <= t ? point : at
          return meeting(p, ball, speed, field, t - pursuitInterval, mid, plant)!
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
      if (timed && time <= t) return meeting(p, ball, speed, field, t - pursuitInterval, t) ??
        { point: end, time, exitsFirst: true }
      return { point: end, time, exitsFirst: time > t }
    }
    // A stopped ball or the last sample still needs an exact time, even if late.
    const last = step === pursuitSteps || (!point.vx && !point.vy)
    if (!last && withinLimit && beyondReach(p, point, t)) continue
    const time = arrival(p, point)
    if (timed && step && time <= t) return meeting(p, ball, speed, field, t - pursuitInterval, t, point)!
    if (time <= t || last) return { point, time, exitsFirst: false }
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

// Rank a live approach from private observations. Assume a roll without recent samples.
// Other players are evaluated separately in the route risk calculation.
const horizon = 1.5
export function forecastRelease(self: Runner, ball: Ball, kick: Kick, options: Options = {}, boot?: Boot, estimate?: PhysicalBall) {
  const runner = { ...self }
  const players = [runner]
  const move = motor(boot && new Map([[self.id, { phase: boot.phase, plant: boot.plant,
    swing: boot.swing, preparationSteps: boot.preparationSteps ?? 0 }]]))
  const spent = new Set<number>()
  let start: Boot[] = [boot ? { ...boot } : { ...shift(self, self.facing, OFFSET), plant: -1, phase: 0, swing: 0 }]
  let state = estimate ?? {
    position: { x: ball.x, y: ball.y, z: 0 },
    velocity: { x: ball.vx, y: ball.vy, z: 0 },
    spin: { x: -ball.vy / RADIUS, y: ball.vx / RADIUS, z: 0 }
  }
  let previous = ball
  for (let tick = 0; tick < horizon * TICK_HZ; tick++) {
    const { x, y } = state.position
    const seen = tick ? { x, y, vx: (x - previous.x) * TICK_HZ, vy: (y - previous.y) * TICK_HZ, age: ball.age } : ball
    previous = seen
    const command = approach(runner, seen, kick, false, true, options.placeContact)
    const commands = [command]
    for (let i = 0; i < substeps; i++) {
      const end = move(players, commands, options.pitch)
      const step = stepBall(state, players, commands, { start, end, spent }, self.team,
        undefined, options.pitch, options.homeDirection,
        kick.action === 'shoot' ? touches => touches.some(c => c.kind === 'strike') : undefined)
      const hit = command.swing > 0 && step.contacts.find(c => c.kind === 'strike')
      if (hit) return { delay: (tick * substeps + i + hit.fraction) * DT, point: hit.position, swing: end[0].swing, launch: step.ball }
      if (step.exit || spent.size) return
      state = step.ball
      start = end
    }
  }
}

// Live approaches can correct contact. Restarts use a stationary run-up instead.
function timedApproach(options: Options, view: Belief) {
  return options.timedRoutes && !view.restart
}

function chooseKick(belief: Belief, ball: Ball, options: Options, boot: Boot | undefined,
    samples: Sample[] | undefined, runs?: ReadonlyMap<string, number>, onlyReceiver?: string): Kick {
  const timed = timedApproach(options, belief)
  const estimate = timed && samples ? estimateBall(ball, samples) : undefined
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
    const release = timed ? forecastRelease(self, ball, kick, options, boot, estimate) : undefined
    if (kick.action === 'shoot' && release && stopsShort(release.launch, goal.x)) return
    // An unresolved approach pays the forecast horizon, without inventing a strike.
    const delay = timed ? release?.delay ?? horizon : 0
    const start = release?.point ?? (delay ? roll(ball, delay) : ball)
    const defenders = delay ? rivals.map(p => projectRun(p, delay, p.age)) : rivals
    const receiverAtKick = receiver && delay ? projectRun(receiver, delay, receiver.age) : receiver
    const runner = options.timedRoutes && (receiverAtKick ?? (kick.action === 'carry' ? self : undefined))
    // Price a pass at the predicted boot speed. Keep the full request for execution.
    const delivery = receiver ? release?.swing ?? kick.swing : kick.swing
    const end = runner ? meetingPoint(start, kick.aim, delivery, runner) : kick.aim
    const risk = timed && receiver ? passDanger(defenders, start, end, delivery)
      : danger(defenders, start, end, pace, runner ? delivery : undefined)
    if (receiver && timed) kick.route = { id: receiver.id, x: receiver.x, y: receiver.y, risk }
    const metres = distance(ball, kick.aim)
    const benefit = options.value?.(belief, kick, {
      base, metres, arrival: end, seconds: runner ? passTime(distance(start, end), delivery) : metres / pace, receiver
    }) ?? base
    // Price preparation once instead of adding a second penalty for turning.
    // A half second lost to the approach costs roughly one open short pass.
    const cost = restart ? 0 : options.timedRoutes ? 2 * delay : .55 * Math.abs(wrap(angle(ball, kick.aim) - approach))
    const utility = benefit - cost - 5 * risk
    if (utility > value) { best = kick; value = utility }
  }
  // A carry requires a second touch. After a restart that touch belongs
  // to someone else, so retaining the ball requires finding an outlet.
  if (!restart && onlyReceiver === undefined) {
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
    if (onlyReceiver !== undefined && mate.id !== onlyReceiver) continue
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
  if (onlyReceiver === undefined && opening > .15) {
    // Allow for the radius and about .10 radians of directional error
    // (95th percentile over stationary and rolling ground-shot trials).
    // The same angle needs a wider margin at range and from the side.
    // Most of that error is the deflection of an oblique strike. A placed
    // contact leaves about .05 radians on the same measure.
    const error = timed && options.placeContact ? .05 : .10
    const corner = options.timedRoutes
      ? Math.max(0, field.goalWidth / 2 - RADIUS - error * range / opening)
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

function approach(self: Runner, ball: Ball, kick: Kick, needRunUp: boolean, movingTouch = false, placeContact = false): Intent {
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
    const swing = (line: number) => {
      const centre = shift(ball, line, -contactDistance)
      const bootHeading = atan2(centre.y - self.y + (ball.vy - self.vy) * dt,
        centre.x - self.x + (ball.vx - self.vx) * dt)
      const correction = clamp(wrap(bootHeading - facing), running.turn / TICK_HZ)
      return facing + correction
    }
    // The ball leaves along the line of contact only off a square swing at
    // a ball that is not rolling across it. Turn the contact away by the
    // expected deflection. Moving it changes the swing, so settle in passes.
    let line = facing
    if (placeContact) for (let pass = 0; pass < 3; pass++)
      line = facing - deflection(ball, line, swing(line), kick.swing)
    return { ...kick, facing: swing(line), target }
  }
  // Start preparation before reaching the ball. The motor and contact sweep
  // decide whether the player actually gets a foot through it.
  return { ...kick, facing, target }
}

export function makeBrain(support: Support, options: Options = {}) {
  if (options.placeContact && !options.timedRoutes) throw new RangeError('placeContact requires timedRoutes')
  const { observe, adapt = true, release, pitch: field = small, contest, attention } = options
  return (memory = playerMemory()): ReturnType<Brain> => {
    const gaze = attention || options.lookAround ? (memory.gaze ??= {}) : undefined
    const look = makeSensor(memory.sensor, options.peripheral, gaze)
    const readRuns = adapt ? makeRunReader(memory.runs) : undefined
    let { scan, commitment, requesting } = memory
    function decide(belief: Belief, boot?: Boot): Intent {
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
        for (const p of others) {
          if (p.team !== self.team || p.id === belief.restrictedPlayer) continue
          if (contest && !contest(belief, p)) continue
          const time = intercept(p, ball, field, !!options.timedRoutes).time + .5 * p.age
          if (time < me.time || (time === me.time && p.id < self.id)) return support(belief)
        }
        const speed = Math.hypot(ball.vx, ball.vy)
        const d = distance(self, ball)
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
      if (commitment && (tick >= commitment.end || distance(ball, commitment.from) > .7))
        commitment = undefined
      // Recheck the same receiver with the same projected meeting point and
      // risk model as a new pass. A change of aim alone keeps the old deadline.
      let replacement: Kick | undefined
      const route = commitment?.kick.route
      const original = commitment?.kick
      if (commitment && route && !restart && !ball.age && !belief.recovering) {
        const mate = others.find(p => p.id === route.id)
        const shifted = mate && !mate.age && distance(mate, route) > contactDistance
        const screen = route.risk < .5 && others.some(p => p.team !== self.team && !p.age)
        const sign = attacks(self.team, options.homeDirection)
        const line = options.offside && mate && !mate.age ? readLine(belief, sign) : undefined
        const offside = mate && line !== undefined && sign * mate.x > line
        if (shifted || screen || offside) {
          const revised = chooseKick(belief, ball, options, boot, memory.sensor.samples, runs, route.id)
          if (offside || (shifted && !revised.route) || (revised.route && route.risk < .5 && revised.route.risk >= .5)) {
            const best = chooseKick(belief, ball, options, boot, memory.sensor.samples, runs)
            if (best.route?.id === route.id) commitment.kick = best
            else {
              replacement = best
              commitment = undefined
            }
          } else if (shifted) commitment.kick = revised
        }
      }
      // Replay must point to the observation that supplied the current aim.
      if (commitment && original !== commitment.kick) commitment.chosenAt = tick
      if (!commitment) {
        // The previous contact spent this swing. A new request cannot
        // push through it. Make room and release the leg until it is ready.
        if (belief.recovering) {
          return { action: 'hold', facing: bearing, target: shift(ball, bearing, -plantDistance), swing: 0,
            reason: 'Bring my foot back before another strike.' }
        }
        const kick = replacement ?? chooseKick(belief, ball, options, boot, memory.sensor.samples, runs)
        // Reconsider while waiting or walking up. Once close enough to
        // circle the stationary ball, allow time to plant on the chosen
        // side. This expires even if positioning or contact fails.
        const preparing = restart && !restart.waiting && distance(self, ball) <= approachDistance
        // A turn to the other side of a live ball can take longer than a
        // swing. Allow the body to reach the chosen plant before comparing
        // routes again. A moving ball still invalidates this approach.
        const plant = shift(ball, angle(ball, kick.aim), -plantDistance)
        const setup = timedApproach(options, belief) ? arrival(self, plant, 0) : 0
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
        timedApproach(options, belief), options.placeContact)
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
      let intent = decide(belief, sight.ownBoot)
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
      if (gaze) {
        const asked = attention?.(belief, intent.action)
        const target = options.lookAround ? lookAround(belief, asked, options.peripheral) : asked
        if (target !== undefined && !Number.isFinite(target)) throw new RangeError('Invalid gaze bearing')
        gaze.target = target
      }
      if (observe) observe(structuredClone(belief))
      options.record?.(belief, copyIntent(intent))
      return intent
    }
  }
}
