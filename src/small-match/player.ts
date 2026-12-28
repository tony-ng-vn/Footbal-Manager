import { respond, type Response } from './keeper.ts'
import { distribute } from './distribution.ts'
import { estimateBall, rollingBall, type Sample } from './perception/ball.ts'
import { forecastKicks, stopsShort } from './rules/contact.ts'
import { sin, cos, atan2, angle, wrap } from './angles.ts'
import { TICK_HZ } from '../types.ts'
import { DT, RADIUS, type Ball as PhysicalBall } from '../physics/types.ts'
import { OFFSET, substeps, between, distance, inside, limit, approachTime, canPlay, copyIntent, contactDistance, limits, outfieldRun, swingLimit, windup, field as small, type Boot, type Pitch, type MarkedPitch, type Direction, type Belief, type Brain, type Intent, type Point, type Race, type Runner, type Support } from './model.ts'
import { attacks } from './rules/boundary.ts'
import { arrival, beyondReach, danger, deflection, meetingPoint, observedArrival, passDanger, passSwing, gradedPassSwing, passClock, passTime, receptionTime } from './perception/reach.ts'
import { readLine } from './perception/line.ts'
import { makeRunReader, runMemory } from './perception/runs.ts'
import { makeSensor, projectRun, roll, type SensorMemory } from './perception/sight.ts'
import { lookAround, turn, type Attention, type GazeMemory } from './perception/gaze.ts'

type Ball = NonNullable<Belief['ball']>
type Seen = Belief['others'][number]
type Route = Point & { id: string, risk: number }
type Kick = { route?: Route, action: 'shoot' | 'carry' | 'pass', aim: Point, swing: number, reason: string }
// Delaying preserves the aim. Reconsidering drops it for the next observation.
export type Release = (view: Belief, plan: Intent) => 'go' | 'delay' | 'reconsider'
type Memory<Sensor = SensorMemory> = {
  response?: Response
  sensor: Sensor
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
  lookAround?: boolean
  // These objects can outlive this decision. Keep only detached values in memory.
  record?: (belief: Belief, intent: Intent) => void
}
// Requested boot speed (m/s), never the speed of the resulting ball.
const shortTouch = 2.7, openTouch = 4
const finishDistance = .48 // metres from the ball when stepping into a strike
const plantDistance = .96
const approachDistance = 2.2 // metres to the ball when the final approach can begin
const shift = (a: Point, direction: number, metres: number) =>
  ({ x: a.x + metres * cos(direction), y: a.y + metres * sin(direction) })

// Turn the boot onto the incoming path, allowing for lateral drift.
function receiveFacing(self: Runner, ball: Ball, speed: number, course: number) {
  const ux = ball.vx / speed, uy = ball.vy / speed
  const dx = self.x - ball.x, dy = self.y - ball.y
  const remaining = receptionTime(self, ball, speed)
  if (remaining >= .5) return course + Math.PI
  const across = dy * ux - dx * uy
  const drift = (self.vy * ux - self.vx * uy) * Math.min(.1, remaining)
  const lateral = across + drift
  const turn = atan2(lateral, Math.sqrt(Math.max(0, OFFSET * OFFSET - lateral * lateral)))
  return course + Math.PI + limit(turn, 1.2) * Math.min(1, 1.5 - remaining * 3)
}

function toLine(start: number, end: number, limit: number) {
  if (Math.abs(end) <= limit) return 1
  if (Math.abs(start) >= limit) return 0
  return (Math.sign(end) * limit - start) / (end - start)
}

const pursuitInterval = .15
const pursuitSteps = 14
export const pursuitSeconds = pursuitInterval * pursuitSteps

const inPlay = (p: Point, field: Pitch, margin = 0) =>
  Math.abs(p.x) <= field.length / 2 - margin && Math.abs(p.y) <= field.width / 2 - margin

// Refine the race time but keep the original plant target so the runner can stop there.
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
  return pursuit(ball, field, timed)(p)
}

// Share one rolling path across runners.
export function pursuit(ball: Ball, field: Pitch, timed = true) {
  const speed = Math.hypot(ball.vx, ball.vy)
  const path: ReturnType<typeof roll>[] = []
  return (p: Runner) => {
    // A fast pass can cross the runner between samples.
    let along = timed ? (p.x - ball.x) * ball.vx + (p.y - ball.y) * ball.vy : 0
    for (let step = 0; ; step++) {
      const t = step * pursuitInterval
      const point = path[step] ??= roll(ball, t, speed)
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
      const out = !inPlay(point, field)
      const last = out || step === pursuitSteps || (!point.vx && !point.vy)
      if (!last && beyondReach(p, point, t)) continue
      let target: Point = point
      if (out) {
        const part = Math.min(toLine(ball.x, point.x, field.length / 2), toLine(ball.y, point.y, field.width / 2))
        target = inside(between(ball, point, part), field, 0)
      }
      const time = arrival(p, target)
      if (!last && time > t) continue
      const result = { point: target, time, exitsFirst: out && (timed || time > t) }
      if (!timed || !step || time > t) return result
      return meeting(p, ball, speed, field, t - pursuitInterval, t, out ? undefined : point) ?? result
    }
  }
}

type Motion = Pick<Runner, 'x' | 'y' | 'vx' | 'vy'>
function sameMotion(a: Motion, b: Motion) {
  return Object.is(a.x, b.x) && Object.is(a.y, b.y) && Object.is(a.vx, b.vx) && Object.is(a.vy, b.vy)
}

// Bind only the built-in roles' private options. Never read a hook from a custom policy.
const sharedPursuit = new WeakMap<Options, (tick: number, ball: Ball) => Race>()

/** @internal One half of built-in roles only. A custom support policy can retain or edit a race. */
export function periodPursuit(field: Pitch) {
  // Frozen accessors can still change the limits between calls.
  if (!Object.isFrozen(field) || typeof Object.getOwnPropertyDescriptor(field, 'length')?.value !== 'number'
      || typeof Object.getOwnPropertyDescriptor(field, 'width')?.value !== 'number') return

  let current: { tick: number, ball: Ball, race: Race } | undefined
  function forBall(tick: number, ball: Ball): Race {
    if (ball.age !== 0) return pursuit(ball, field)
    if (current?.tick === tick)
      return sameMotion(current.ball, ball) ? current.race : pursuit(ball, field)

    // Observers can keep and mutate their sightings. Retain only detached measurements.
    const copy = { ...ball }
    const search = pursuit(copy, field)
    const results = new Map<string, Motion & { result: ReturnType<Race> }>()
    const race = (p: Runner) => {
      if (p.race !== outfieldRun || !('age' in p) || p.age !== 0) return search(p)
      const old = results.get(p.id)
      if (old && sameMotion(old, p)) return old.result
      const result = search(p)
      results.set(p.id, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, result })
      return result
    }
    current = { tick, ball: copy, race }
    return race
  }
  return (support: Support, options: Options) => {
    if (options.pitch === field && options.timedRoutes) sharedPursuit.set(options, forBall)
    return { support, options }
  }
}

// When unchallenged, let a slowing pass come to a planted foot instead of racing it.
function settle({ self, others }: Belief, ball: Ball, field: Pitch, speed: number) {
  if (self.keeper || ball.age) return
  const seconds = receptionTime({ ...self, vx: 0, vy: 0 }, ball, speed)
  if (seconds > pursuitSeconds) return
  const point = roll(ball, seconds, speed)
  if (Math.abs(point.x) >= field.length / 2 || Math.abs(point.y) >= field.width / 2 ||
      arrival(self, point) > seconds) return
  // Leave a braking interval and allow for unseen travel by the opponent.
  let checked = false
  for (const p of others) if (p.team !== self.team) {
    if (arrival(p, point) <= seconds + approachTime + p.age) return
    checked ||= p.age <= approachTime
  }
  if (checked) return point
}

// Forecast the approach from sightings, assuming a roll when samples are missing.
const horizon = 1.5
const fullForecast = horizon * TICK_HZ
const delayCost = (seconds: number) => 2 * seconds

type FixedBenefit = (action: 'carry' | 'shoot', base: number, metres: number) => number
const fixedBenefits = new WeakMap<Options, { value: NonNullable<Choices['value']>, benefit: FixedBenefit }>()

/** @internal Only the untuned scorer knows which benefits are independent of the forecast. */
export function bindFixedBenefits(options: Options, benefit: FixedBenefit) {
  if (options.value) fixedBenefits.set(options, { value: options.value, benefit })
}

// Find the first observation that loses even with immediate contact and zero risk.
// Use the same arithmetic as a strike at fraction zero. Keep exact ties.
function forecastTicks(benefit: number, leader: number) {
  let low = 0, high = fullForecast
  while (low < high) {
    const tick = Math.floor((low + high) / 2)
    if (benefit - delayCost(tick * substeps * DT) < leader) high = tick
    else low = tick + 1
  }
  return low
}

export function forecastRelease(self: Runner, ball: Ball, kick: Kick, options: Options = {}, boot?: Boot, estimate?: PhysicalBall) {
  return forecast(self, ball, kick, options, boot, forecastKicks(estimate ?? rollingBall(ball)))
}

function forecast(self: Runner, ball: Ball, kick: Kick, options: Options, boot: Boot | undefined,
  predict: ReturnType<typeof forecastKicks>, ticks = fullForecast) {
  // The ball at the impulse can differ from the state at the end of this step.
  const stop = kick.action === 'shoot' || (kick.action === 'pass' && !!self.physical?.passSpeed)
  let previous = ball
  return predict(self, boot, options, ticks, stop, (player, tick, x, y) => {
    const seen = tick ? { x, y, vx: (x - previous.x) * TICK_HZ, vy: (y - previous.y) * TICK_HZ, age: ball.age } : ball
    previous = seen
    return approach(player, seen, kick, false, true, options.placeContact)
  })
}

function chooseKick(belief: Belief, ball: Ball, options: Options, boot: Boot | undefined,
    samples: Sample[] | undefined, runs?: ReadonlyMap<string, number>, onlyReceiver?: string): Kick {
  const { self, others, restart } = belief
  const timed = options.timedRoutes && !restart
  const estimate = timed && samples ? estimateBall(ball, samples) : undefined
  const predict = estimate && forecastKicks(estimate, onlyReceiver === undefined)
  const { pitch: field = small, homeDirection } = options
  const direction = attacks(self.team, homeDirection)
  const goal = { x: direction * field.length / 2, y: 0 }
  const range = distance(ball, goal)
  const rivals = others.filter(p => p.team !== self.team)
  const pressure = rivals.reduce((max, p) => Math.max(max, 1 - distance(ball, p) / 3 - p.age), 0)
  const approach = angle(self, ball)
  const bound = timed && fixedBenefits.get(options)
  // A replacement getter must see only the ordinary scoring calls.
  const fixed = bound && Object.getOwnPropertyDescriptor(options, 'value')?.value === bound.value ? bound.benefit : undefined
  let best: Kick | undefined
  let value = -Infinity
  function consider(kick: Kick, base: number, pace: number, receiver?: Seen) {
    // A request can use less than the available swing. The motor may still
    // make contact before the requested speed is reached.
    kick.swing = Math.min(kick.swing, swingLimit(limits(self), kick.action))
    const ticks = fixed && kick.action !== 'pass'
      ? forecastTicks(fixed(kick.action, base, distance(ball, kick.aim)), value) : fullForecast
    if (!ticks) return
    const release = timed ? forecast(self, ball, kick, options, boot, predict ?? forecastKicks(rollingBall(ball)), ticks) : undefined
    // A later strike and an unresolved approach (charged the full horizon) both lose.
    if (!release && ticks < fullForecast) return
    const shot = timed && kick.action === 'shoot' && !self.keeper && self.physical?.shotSpeed !== undefined
    if (shot && !release) return
    if (kick.action === 'shoot' && release && stopsShort(release.launch, goal.x)) return
    // An unresolved approach pays the forecast horizon, without inventing a strike.
    const delay = timed ? release?.delay ?? horizon : 0
    const start = release?.point ?? (delay ? roll(ball, delay) : ball)
    const defenders = delay ? rivals.map(p => projectRun(p, delay, p.age)) : rivals
    const receiverAtKick = receiver && delay ? projectRun(receiver, delay, receiver.age) : receiver
    const runner = options.timedRoutes && (receiverAtKick ?? (kick.action === 'carry' ? self : undefined))
    // Price a pass at the predicted boot speed. Keep the full request for execution.
    const delivery = receiver ? release?.swing ?? kick.swing : kick.swing
    const clock = receiver && release && self.physical?.passSpeed ? passClock(release.launch, delivery) : undefined
    const end = runner ? meetingPoint(start, kick.aim, delivery, runner, clock) : kick.aim
    let risk = timed && receiver ? passDanger(defenders, start, end, delivery, clock)
      : danger(defenders, start, end, pace, runner ? delivery : undefined)
    // A defender can reach the launch point before the shot leaves. Use the
    // stronger threat so a single defender is not counted twice.
    if (shot) {
      for (const p of rivals) {
        if (p.keeper) continue
        const margin = delay - arrival(p, start)
        risk = Math.max(risk, Math.min(1, .5 + 1.6 * margin) / (1 + p.age))
      }
    }
    if (receiver && timed) kick.route = { id: receiver.id, x: receiver.x, y: receiver.y, risk }
    const metres = distance(ball, kick.aim)
    const length = distance(start, end)
    const seconds = runner ? clock?.(length) ?? passTime(length, delivery) : metres / pace
    const benefit = options.value?.(belief, kick, {
      base, metres, arrival: end, seconds, receiver
    }) ?? base
    // Charge for preparation once. Half a second costs about one open short pass.
    const cost = restart ? 0 : options.timedRoutes ? delayCost(delay) : .55 * Math.abs(wrap(angle(ball, kick.aim) - approach))
    const utility = benefit - cost - 5 * risk
    // A carry used to be considered before any pass. Keep the first winner within each group.
    if (utility > value || (fixed && utility === value && kick.action === 'carry' && best?.action === 'pass')) {
      best = kick
      value = utility
    }
  }
  // A restart taker cannot take the second touch of a carry.
  function carries() {
    const forward = angle(ball, goal)
    const turns = [0, -.65, .65, -1.3, 1.3]
    // Include a touch along the current approach under pressure.
    if (options.timedRoutes) turns.push(wrap(approach - forward))
    for (const turn of turns) {
      const facing = forward + turn
      const short = inside(shift(ball, facing, 2.6), field)
      // Compare progress over the same short distance even for a longer touch.
      const gain = range - distance(short, goal)
      // Leave a recovery step and enough space to stop inside the field.
      let aim = short
      if (options.timedRoutes) {
        const beyond = shift(ball, facing, 4.5)
        const mine = arrival(self, beyond)
        if (inPlay(beyond, field, .8) && rivals.every(p => observedArrival(p, beyond) - mine > .35)) aim = beyond
      }
      const open = aim !== short
      const swing = open ? openTouch : shortTouch
      const reason = open ? 'Push ahead with time to reach the next touch.' : 'Take a short touch into space.'
      consider({ action: 'carry', aim, swing, reason }, .7 + .9 * gain - 1.6 * pressure, 3)
    }
  }
  // Only the fixed scorer can use passes to rule out carries. Hooks keep their call order.
  if (!fixed && !restart && onlyReceiver === undefined) carries()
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
    const swing = !restart && self.physical?.passSpeed ? gradedPassSwing(d) : passSwing(d)
    consider({ action: 'pass', aim, swing,
      reason: `Lead ${mate.id} by ${lead.toFixed(2)} s, last seen ${mate.age.toFixed(2)} s ago.` },
    .9 + .7 * progress - .04 * d + 2 * needOutlet - 2 * mate.age, 7, mate)
  }
  if (fixed && onlyReceiver === undefined) carries()
  const opening = Math.abs(goal.x - ball.x) / (range || 1)
  if (onlyReceiver === undefined && opening > .15) {
    // Ground-shot trials put the 95th percentile error at .10 radians, or .05 with placed contact.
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
      consider({ action: 'shoot', aim, swing: swingLimit(limits(self), 'shoot'), reason: `Shoot through the gap from ${range.toFixed(1)} m.` },
        10.8 - .6 * range - bias - 5 * (1 - opening), 12)
    }
  }
  return best ?? { action: 'pass', aim: inside(ball, field, 3), swing: 4,
    reason: 'No clear target. Play infield and offer support.' }
}

function approach(self: Runner, ball: Ball, kick: Kick, needRunUp: boolean, movingTouch = false, placeContact = false): Intent {
  const bearing = angle(self, ball)
  const facing = angle(ball, kick.aim)
  const turn = wrap(facing - bearing)
  const d = distance(self, ball)
  // Circle the ball to avoid touching it from the wrong side.
  const around = Math.abs(turn) > 1 && d < 2
  const across = Math.abs(d * sin(turn))
  const linedUp = Math.abs(turn) < .5 && across < .2
  // Lead a moving ball by the time the motor needs to close on its target.
  const mark = movingTouch && !ball.age ? roll(ball, approachTime) : ball
  const finish = movingTouch && kick.action === 'carry' ? OFFSET : finishDistance
  const target = around ? shift(ball, bearing + limit(turn, .9), -.94)
    : shift(mark, facing, linedUp ? -finish : -.84)
  if (ball.age || !linedUp || d > approachDistance) {
    return { action: 'chase', target, swing: 0, aim: kick.aim, facing: around || ball.age ? bearing : facing,
      reason: ball.age ? `Recover sight of the ball, last seen ${ball.age.toFixed(2)} s ago.`
        : `Get behind the ball to ${kick.action}.` }
  }
  if (needRunUp) {
    // Leave room to plant while still moving towards the dead ball.
    const closing = self.vx * cos(bearing) + self.vy * sin(bearing)
    const prepare = windup(kick.swing, limits(self))
    if (d < .78 + Math.max(0, closing) * prepare || Math.abs(wrap(self.facing - facing)) > .2 || across > .09) {
      return { action: 'chase', target: shift(ball, facing, -plantDistance), facing, aim: kick.aim, swing: 0,
        reason: 'Leave room to plant and swing through the restart.' }
    }
  }
  if (movingTouch && kick.action !== 'carry') {
    // Aim the boot behind the ball using relative motion at mid-tick.
    const dt = .5 / TICK_HZ
    const swing = (line: number) => {
      const centre = shift(ball, line, -contactDistance)
      const bootHeading = atan2(centre.y - self.y + (ball.vy - self.vy) * dt,
        centre.x - self.x + (ball.vx - self.vx) * dt)
      const correction = limit(wrap(bootHeading - facing), limits(self).turn / TICK_HZ)
      return facing + correction
    }
    // Iterate because shifting the contact changes the swing and hence the deflection.
    let line = facing
    if (placeContact) for (let pass = 0; pass < 3; pass++)
      line = facing - deflection(ball, line, swing(line), kick.swing)
    return { ...kick, facing: swing(line), target }
  }
  return { ...kick, facing, target }
}

export type RolePolicy = (number: number, tick: number) => { support: Support, options: Options }

// Assign a role on the first sight. Only the built-in sensor receives the raw runners.
export function roleBrain(policy: RolePolicy): Brain {
  return () => {
    let decide: ReturnType<Brain>
    return sight => {
      if (!decide) {
        const { support, options } = policy(sight.self.number, sight.tick)
        decide = makeBrain(support, options)()
      }
      return decide(sight)
    }
  }
}

export function makeBrain(support: Support, options: Options = {}, recordBelief?: (belief: Belief) => void) {
  if (options.placeContact && !options.timedRoutes) throw new RangeError('placeContact requires timedRoutes')
  const shared = sharedPursuit.get(options)
  const { observe, adapt = true, release, pitch: field = small, contest, attention } = options
  return (saved?: Memory): ReturnType<Brain> => {
    const memory: Memory<Partial<SensorMemory>> = saved ?? { sensor: {}, runs: runMemory() }
    const gaze = attention || options.lookAround ? (memory.gaze ??= {}) : undefined
    const look = makeSensor(memory.sensor, options.peripheral, gaze)
    const readRuns = adapt ? makeRunReader(memory.runs) : undefined
    let { commitment } = memory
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
      if (restart) {
        if (restart.taker !== self.id) return support(belief)
        // End the restart scan after one full turn even if every outlet is hidden.
        const scan = memory.scan ??= { facing: self.facing, turned: 0 }
        scan.turned += wrap(self.facing - scan.facing)
        scan.facing = self.facing
        if (!commitment && scan.turned < 2 * Math.PI &&
            !others.some(p => p.team === self.team && p.age < .6)) {
          return { action: 'scan', target: { x: self.x, y: self.y }, facing: self.facing + Math.PI / 2, swing: 0,
            reason: 'Check over my shoulder for a teammate before restarting.' }
        }
      } else {
        memory.scan = undefined
        const eligible = (p: Runner) => canPlay(belief, p) && (!contest || contest(belief, p))
        if (!eligible(self)) return support(belief)
        const race = shared?.(tick, ball) ?? pursuit(ball, field, !!options.timedRoutes)
        const me = race(self)
        for (const p of others) {
          if (p.team !== self.team || !eligible(p)) continue
          const time = race(p).time + .5 * p.age
          if (time < me.time || (time === me.time && p.id < self.id))
            return support(belief, options.timedRoutes ? race : undefined)
        }
        const speed = Math.hypot(ball.vx, ball.vy)
        const incoming = -(cos(bearing) * ball.vx + sin(bearing) * ball.vy)
        const d = distance(self, ball)
        if (belief.justTouched && speed > 1.5 && d < 1.1) {
          if (options.timedRoutes && !ball.age && commitment?.kick.action === 'carry' &&
              speed < limits(self).speed && incoming < -.5 * speed) {
            const next = roll(ball, 1 / TICK_HZ + windup(commitment.kick.swing, limits(self)), speed)
            return { action: 'chase', facing: bearing, target: shift(next, bearing, -finishDistance), swing: 0,
              reason: 'Follow the short touch while recovering my foot.' }
          }
          return { action: 'hold', facing: bearing, target: { x: self.x, y: self.y }, swing: 0,
            reason: 'Recover balance after contact.' }
        }
        const pressure = options.closeDown?.(belief)
        if (pressure) {
          commitment = undefined
          return pressure
        }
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
      const timed = options.timedRoutes && !restart
      const choose = (id?: string) => chooseKick(belief, ball, options, boot, memory.sensor.samples, runs, id)
      let replacement: Kick | undefined
      // Rechecking a pass uses the original ranking. A new lead keeps the old deadline.
      const route = commitment?.kick.route
      if (commitment && route && !restart && !ball.age && !belief.recovering) {
        const mate = others.find(p => p.id === route.id && !p.age)
        const shifted = mate && distance(mate, route) > contactDistance
        const sign = attacks(self.team, options.homeDirection)
        const line = options.offside && mate ? readLine(belief, sign) : undefined
        if (mate && line !== undefined && sign * mate.x > line) commitment = undefined
        else if (shifted || (route.risk < .5 && others.some(p => p.team !== self.team && !p.age))) {
          const revised = choose(route.id)
          const blocked = revised.route && route.risk < .5 && revised.route.risk >= .5
          if (blocked || (shifted && !revised.route)) replacement = choose()
          else if (shifted) replacement = revised
          if (replacement?.route?.id === route.id) {
            commitment.kick = replacement
            commitment.chosenAt = tick
          } else if (replacement) commitment = undefined
        }
      }
      if (!commitment) {
        if (belief.recovering) {
          return { action: 'hold', facing: bearing, target: shift(ball, bearing, -plantDistance), swing: 0,
            reason: 'Bring my foot back before another strike.' }
        }
        const kick = replacement ?? choose()
        // Allow time to reach the plant. Movement of the ball can invalidate the plan sooner.
        let seconds = .35
        if (timed) seconds += arrival(self, shift(ball, angle(ball, kick.aim), -plantDistance), 0)
        else if (restart && !restart.waiting && distance(self, ball) <= approachDistance)
          seconds = options.restartSetup ?? seconds
        commitment = { kick, from: { x: ball.x, y: ball.y }, end: tick + Math.ceil(seconds * TICK_HZ), restart: !!restart, swinging: false }
        if (options.timedRoutes) commitment.chosenAt = tick
      }
      if (restart?.waiting) {
        commitment.swinging = false
        const { aim } = commitment.kick
        const facing = angle(ball, aim)
        return { action: 'hold', aim, facing, target: shift(ball, facing, -plantDistance), swing: 0,
          reason: restart.kind === 'kickoff' ? 'Get ready while the teams return to their halves.'
            : 'Wait for the opponents to give the restart enough space.' }
      }
      const intent = approach(self, ball, commitment.kick, !!restart && !commitment.swinging,
        timed, options.placeContact)
      if (!commitment.swinging && intent.swing > 0 && (restart || options.timedRoutes)) {
        commitment.swinging = true
        // Protect the first swing when reaching the plant uses the full approach estimate.
        const finish = restart ? .65 : approachTime + windup(intent.swing, limits(self), intent.action)
        const end = tick + Math.ceil(finish * TICK_HZ)
        commitment.end = restart ? end : Math.max(commitment.end, end)
      }
      return intent
    }
    return sight => {
      if (gaze) turn(gaze, sight.self.facing, sight.tick)
      const belief = look(sight)
      if (options.estimateTouches) {
        // Infer release from a felt or visible touch. Only the original taker is public.
        const { restart, self, ball, others, justTouched } = belief
        const taker = memory.restartTaker
        if (restart) memory.restartTaker = { id: restart.taker, away: false }
        else if (taker) {
          // After separation, a new felt touch in continuing play can reveal a missed return pass.
          const felt = justTouched && (self.id !== taker.id || taker.away)
          const seen = ball?.age === 0 && others.some(p => p.age === 0 && p.id !== taker.id &&
            distance(p, ball) <= OFFSET + contactDistance)
          if (felt || seen) memory.restartTaker = undefined
          else if (self.id === taker.id && !justTouched && ball?.age === 0 &&
            distance(self, ball) > limits(self).speed * approachTime) taker.away = true
        }
        belief.restrictedPlayer = restart ? undefined : memory.restartTaker?.id
      }
      const sign = attacks(belief.self.team, options.homeDirection)
      const { heldFor, holder } = belief
      if (holder) {
        commitment = undefined
        memory.response = undefined
      }
      let intent = heldFor !== undefined ? distribute(belief, sign, heldFor)
        : holder ? support(belief) : decide(belief, sight.ownBoot)
      // Keep the original decision tick across the approach.
      if (commitment?.chosenAt !== undefined && intent.aim)
        intent.chosenAt = commitment.chosenAt
      // A cancelled swing can still power a strike during recovery.
      if (release && !memory.requesting && !sight.bootSwing && !belief.restart && !belief.recovering && intent.swing > 0) {
        const choice = release(structuredClone(belief), structuredClone(intent))
        if (choice !== 'go') {
          if (choice === 'reconsider') commitment = undefined
          intent = { ...intent, action: 'hold', swing: 0, reason: choice === 'reconsider'
            ? 'Keep moving and look again before choosing a kick.' : 'Approach without starting the swing yet.' }
        }
      }
      if (belief.self.keeper && !holder && 'boxDepth' in field) {
        intent = respond(belief, memory.sensor.samples, intent, sign,
          field as MarkedPitch, memory.response ??= { queue: [] })
      }
      memory.requesting = intent.swing > 0
      memory.commitment = commitment
      if (gaze) {
        const asked = attention?.(belief, intent.action)
        const target = options.lookAround ? lookAround(belief, asked, options.peripheral) : asked
        if (target !== undefined && !Number.isFinite(target)) throw new RangeError('Invalid gaze bearing')
        gaze.target = target
      }
      if (observe) observe(structuredClone(belief))
      // Replay already receives detached intents in the engine frame.
      recordBelief?.(belief)
      options.record?.(belief, copyIntent(intent))
      return intent
    }
  }
}
