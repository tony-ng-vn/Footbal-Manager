import { TICK_HZ } from '../types.ts'
import { OFFSET } from '../possession.ts'
import { postDeflection } from '../small-match/rules/frame.ts'
import { atan2, sin, cos } from '../small-match/angles.ts'
import { arrival, receptionTime } from '../small-match/perception/reach.ts'
import { roll } from '../small-match/perception/sight.ts'
import { readLine } from '../small-match/perception/line.ts'
import { trackBall } from '../small-match/perception/gaze.ts'
import { intercept, makeBrain, pursuitSeconds } from '../small-match/player.ts'
import { attacks, retreat } from '../small-match/rules/boundary.ts'
import { approachTime, bodyRadius, bootRadius, running } from '../small-match/model.ts'
import type { Belief, Boot, Brain, Direction, Intent, Point, Runner, Support, Team } from '../small-match/model.ts'
import type { Ground } from './formation.ts'
import { opening } from './offers.ts'
import type { Plan, Role } from './coaching.ts'

const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(x, high))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const angle = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
export type Ability = { peripheral: number, lead: number }
export type Observe = (belief: Belief, intent: Intent) => void
export type BrainOptions = NonNullable<Parameters<typeof makeBrain>[1]>
// Optional research wrapper. It receives one player's hand-written support
// and options before the brain is built and may replace or wrap either.
// The same sensor, motor and contact solver still decide what happens.
// `boot` is this player's own boot as the motor last left it. `wrap`, if
// returned, receives the built brain and may correct its request.
export type Tune = (support: Support, options: BrainOptions,
  player: { role: Role, team: Team, sign: Direction, plan: Plan, boot: () => Boot | undefined }) =>
  { support: Support, options: BrainOptions, wrap?: (decide: ReturnType<Brain>) => ReturnType<Brain> }

// Upfield ground matters in the build-up. Once both points are within two
// box depths, blend towards the angle between the posts at the expected next
// touch. A view as wide as from the centre of the box edge is worth one
// box depth of progress. Defenders are assessed separately in the lane.
function progress(from: Point, to: Point, sign: Direction, pitch: Ground) {
  const depth = (p: Point) => Math.max(0, pitch.length / 2 - sign * p.x)
  const forward = sign * (to.x - from.x)
  const weight = clamp(2 - Math.max(depth(from), depth(to)) / pitch.boxDepth, 0, 1)
  if (!weight) return forward
  const half = pitch.goalWidth / 2
  const opening = (p: Point) => atan2(depth(p) * pitch.goalWidth, depth(p) ** 2 + p.y ** 2 - half ** 2)
  const reference = 2 * atan2(half, pitch.boxDepth)
  const gain = (opening(to) - opening(from)) * pitch.boxDepth / reference
  return forward + weight * (gain - forward)
}

// During the approach of a pass, glance towards the attacking lanes
// across the pitch. Keep the ball in peripheral vision, then allow four
// gaze steps (80 degrees) to look back before the expected touch.
function checkShoulder({ self, ball }: Belief, sign: Direction, pitch: Ground) {
  if (!ball || ball.age) return
  const remaining = receptionTime(self, ball, Math.hypot(ball.vx, ball.vy))
  if (remaining < .25 || remaining > .8) return
  const pass = angle(self, ball)
  const forward = angle(self, { x: sign * pitch.length / 2, y: 0 })
  const turn = atan2(sin(forward - pass), cos(forward - pass))
  // A forward-facing receiver can already see this part of the field.
  if (Math.abs(turn) < Math.PI / 2) return
  return pass + Math.sign(turn) * 75 * Math.PI / 180
}

// During the first strides after a touch, look towards a short outlet
// infield (about 9 m ahead). Keep the ball within 60 degrees of gaze.
// The sensor still has to turn, see past defenders and remember the lane.
function lookInside({ justTouched, self, ball }: Belief, sign: Direction, pitch: Ground) {
  if (!justTouched || !ball || ball.age || distance(self, ball) > 2.5) return
  const foot = angle(self, ball)
  const ahead = Math.min(9, pitch.length / 2 - sign * self.x)
  const turn = atan2(-self.y, sign * ahead) - foot
  return foot + clamp(atan2(sin(turn), cos(turn)), -Math.PI / 3, Math.PI / 3)
}

// When there is time for a glance, check the inside shoulder for cover.
// At the gaze turn limit, 0.2 s reaches the receiver's 75 degree glance.
// Spend the rest of the next second watching the carrier and the ball.
function checkCover(view: Belief, sign: Direction, pitch: Ground, phase: Phase) {
  const { self, ball, tick } = view
  if (!ball) return
  const look = angle(self, ball)
  // Between a tackling step and a second of sprinting, there is
  // time to check the inside channel a short pass (9 m) behind.
  const gap = distance(self, ball)
  if (ball.age || gap < 1.6 || gap > 6) return look
  if (phase.glance === undefined || tick - phase.glance >= TICK_HZ) phase.glance = tick
  if (tick - phase.glance >= .2 * TICK_HZ) return look
  const behind = Math.min(9, pitch.length / 2 + sign * self.x)
  const turn = atan2(-self.y, -sign * behind) - look
  const limit = 75 * Math.PI / 180
  return look + clamp(atan2(sin(turn), cos(turn)), -limit, limit)
}

// Anticipate a roll across our own goal line using only the keeper's
// recent estimate and the same horizon as the interception search.
function projectedCrossing(ball: NonNullable<Belief['ball']>, sign: Direction, pitch: Ground) {
  if (ball.age || sign * ball.vx >= 0) return
  const goal = -sign * pitch.length / 2
  const end = roll(ball, pursuitSeconds)
  if (sign * (end.x - goal) >= 0) return
  return ball.y + (goal - ball.x) * ball.vy / ball.vx
}

// Require a full step (0.9 m) of clearance perpendicular to the path,
// so a glancing ball across the face of goal is still dangerous. A
// forward who might reach the delivery keeps the keeper in the race.
function clearMiss({ self, ball, others }: Belief, sign: Direction, pitch: Ground) {
  if (!ball) return false
  const y = projectedCrossing(ball, sign, pitch)
  if (y === undefined) return false
  const clearance = (Math.abs(y) - pitch.goalWidth / 2) * Math.abs(ball.vx) / Math.hypot(ball.vx, ball.vy)
  return clearance > .9 && !others.some(p => p.team !== self.team && p.age <= .6 &&
    !intercept(p, ball, pitch).exitsFirst)
}

// Narrow the angle by advancing on the line between ball and goal centre.
// With more space behind our line the keeper can offer a deeper passing outlet.
function guard({ self, ball, restart }: Belief, sign: Direction, pitch: Ground): Intent {
  const goal = -sign * pitch.length / 2
  const depth = Math.max(0, sign * (ball!.x - goal))
  const range = Math.hypot(depth, ball!.y)
  const step = clamp(range * .2, 1.1, 10)
  // If a teammate looks closer, cover the ball's line without
  // stepping up into their challenge. They may not have seen the shot
  // or be able to block it. Allow one step (1.1 m) to set off the line.
  const crossing = !restart ? projectedCrossing(ball!, sign, pitch) : undefined
  const shot = crossing !== undefined && Math.abs(crossing) <= pitch.goalWidth / 2
  const mark = step * depth / (range || 1)
  const x = goal + sign * (shot ? Math.min(mark, Math.max(1.1, sign * (self.x - goal))) : mark)
  const y = shot ? crossing + (x - goal) * ball!.vy / ball!.vx : step * ball!.y / (range || 1)
  const target = { x, y: clamp(y, -pitch.goalWidth * .45, pitch.goalWidth * .45) }
  return { action: 'cover', facing: angle(self, ball!), target, swing: 0,
    reason: restart ? 'Stay between the restart and the goal.' : shot
      ? 'Cover the shot path behind the challenge.' : 'Narrow the angle while keeping the goal covered.' }
}

// Check the final steps of a contest. Both the supporting body and
// the effective boot must fit on the observed side of the upright.
function screened(p: Point, ball: Point, pitch: Ground) {
  const dx = ball.x - p.x, dy = ball.y - p.y
  // Allow one braking interval of travel before a further, short step.
  const range = running.speed * approachTime + OFFSET
  if (Math.abs(dx) > range || Math.abs(dy) > range) return
  const length = Math.hypot(dx, dy)
  if (length > OFFSET) {
    const stance = { x: ball.x - dx * OFFSET / length, y: ball.y - dy * OFFSET / length }
    const block = postDeflection(p, stance, bodyRadius, pitch)
    if (block) return block
  }
  return postDeflection(p, ball, bootRadius, pitch)
}

// The first defender still closes down. When a rival has the next touch
// under control, brake on the route to goal instead of running through them.
// On a loose touch the common interception and tackle decisions apply.
function closeDown(view: Belief, sign: Direction, pitch: Ground, plan: Plan): Intent | undefined {
  const { self, others, ball } = view
  if (!ball || ball.age > .25) return
  const obstruction = screened(self, ball, pitch)
  if (obstruction) {
    // Step along the nearer side. The motor still enforces the post,
    // and only physical contact can move the ball.
    const normal = atan2(obstruction.y, obstruction.x)
    const turn = obstruction.x * (ball.y - self.y) - obstruction.y * (ball.x - self.x)
    const tangent = normal + (turn < 0 ? -1 : 1) * Math.PI / 2
    return { action: 'chase', facing: angle(self, ball), swing: 0,
      target: { x: self.x + OFFSET * cos(tangent), y: self.y + OFFSET * sin(tangent) },
      reason: 'Step around the upright to reach the ball.' }
  }
  if (self.keeper) {
    if (!clearMiss(view, sign, pitch)) return
    return { ...guard(view, sign, pitch), reason: 'Let the ball run wide and guard against a late touch.' }
  }
  const gap = distance(self, ball)
  // Look one plant ahead. A ball already travelling beyond the carrier's
  // next stride is available to play, even if it is at their feet now.
  const step = .25
  const next = roll(ball, step)
  let carrier: Belief['others'][number] | undefined
  let nearest = Infinity
  for (const p of others) {
    if (p.team === self.team || p.id === view.restrictedPlayer || p.age > .35) continue
    const reach = distance(p, ball) + 2 * p.age
    if (reach >= nearest) continue
    const future = Math.hypot(next.x - p.x - p.vx * step, next.y - p.y - p.vy * step)
    // Shared motion can identify a dribble even shoulder to shoulder.
    // Otherwise require a clear head start and time to turn back to
    // the ball. Allow for a turn that began since the last sighting.
    const dribbling = !view.justTouched && reach + .1 < gap && future < 1.1 && ball.vx * p.vx + ball.vy * p.vy > 1
    if (!dribbling) {
      if (reach >= Math.min(1.5, gap - .45) || future >= 1.6) continue
      const turn = angle(p, next) - p.facing
      const seconds = Math.abs(atan2(sin(turn), cos(turn))) / running.turn
      if (seconds > arrival(self, next) + p.age) continue
    }
    if (!screened(p, ball, pitch)) { carrier = p; nearest = reach }
  }
  if (!carrier) return
  const dx = -sign * pitch.length / 2 - next.x, dy = -next.y
  const range = Math.hypot(dx, dy)
  if (range < pitch.goalWidth) return
  const ux = dx / range, uy = dy / range
  // Could a teammate reach the inside channel before the dribbler?
  // Look a second of sprinting (6 m) ahead. Discount old observations.
  const lane = { x: next.x + ux * running.speed, y: next.y + uy * running.speed }
  const danger = arrival(carrier, lane)
  const covered = others.some(p => {
    if (p.team !== self.team || p.keeper || p.age > .6) return false
    return (p.x - self.x) * ux + (p.y - self.y) * uy > 1 &&
      arrival(p, lane) + .5 * p.age <= danger
  })
  // Allow one to two steps to react to a change in relative motion.
  // Matching the carrier's stride lets us shorten the gap. Without
  // cover keep an extra sprint step unless the line closes that exit.
  const vx = carrier.vx - self.vx, vy = carrier.vy - self.vy
  const escape = Math.hypot(Math.max(0, vx * ux + vy * uy), vx * uy - vy * ux)
  const reaction = step * (2 - plan.press)
  // Even with help, leave room for the carrier to accelerate away.
  // An unprotected channel allows a full sprint. The touchline removes
  // one reaction stride and limits further space to turn outside.
  const stride = running.speed * reaction
  const outside = Math.max(0, pitch.width / 2 - Math.abs(next.y) - stride)
  const allowance = covered ? .5 * running.acceleration * reaction ** 2 : stride
  // Begin a challenge one step (0.9 m) away, giving back about a
  // step for every two metres still available to turn outside.
  const reserve = Math.min(.4 * outside, allowance)
  const moving = Math.min(stride, escape * reaction)
  const cushion = .9 + Math.max(reserve, moving)
  const space = Math.min(range * .15, cushion)
  const target = { x: next.x + ux * space, y: next.y + uy * space }
  return { action: 'press', facing: runFacing(self, ball, target), target, swing: 0,
    reason: space === cushion && Math.max(reserve, moving) < allowance ? 'Use the touchline to close from inside.'
      : covered ? 'Close the carrier with cover inside.' : 'Stay goal-side and wait for a loose touch.' }
}

// One reading per off-ball decision, private to this player. Do not fill in
// unseen play with the current image. Let the previous judgment fade instead.
type Phase = {
  tick: number, confidence: number, attacking: boolean, release: number, marking?: string, glance?: number,
  offer?: ReturnType<typeof opening>, offset?: Point
}

// An opponent just passed by a fast ball may be closest to it and
// already out of the race. Use the same estimate as the pursuing runner.
function nextTouch(view: Belief, pitch: Ground) {
  let us = Infinity, them = Infinity
  const ball = view.ball!
  const lead = .4 // seconds, two running strides
  // The observed roll stays between these endpoints. Skip a track only
  // when even sprinting the whole search plus the tie margin, with a
  // metre to reach the ball, could not get it into that corridor.
  const end = roll(ball, pursuitSeconds)
  const radius = running.speed * (pursuitSeconds + lead) + 1
  const left = Math.min(ball.x, end.x) - radius, right = Math.max(ball.x, end.x) + radius
  const low = Math.min(ball.y, end.y) - radius, high = Math.max(ball.y, end.y) + radius
  function check(p: Runner, age: number) {
    if (p.id === view.restrictedPlayer || p.x < left || p.x > right || p.y < low || p.y > high) return
    const reach = intercept(p, ball, pitch)
    if (reach.exitsFirst) return
    const time = reach.time + .5 * age
    if (p.team === view.self.team) us = Math.min(us, time)
    else them = Math.min(them, time)
  }
  check(view.self, 0)
  for (const p of view.others) check(p, p.age)
  // Discount a distant prediction over the last second of the search.
  const first = Math.min(us, them)
  if (first >= pursuitSeconds) return 0
  return clamp((them - us) / lead, -1, 1) * Math.min(1, pursuitSeconds - first)
}

function readControl(state: Phase, view: Belief, ally: number, enemy: number, pitch: Ground) {
  if (view.restart) {
    state.confidence = view.restart.team === view.self.team ? 1 : -1
  } else {
    // A couple of strides separate clear control from a contested touch.
    // Discount a ball out of reach and an old estimate of its position.
    const proximity = clamp((6 - Math.min(ally, enemy)) / 4, 0, 1)
    const near = clamp((enemy - ally) / 2, -1, 1) * proximity
    // At a jog, closeness still matters. By sprint speed the next
    // reachable point matters more than who is near the ball right now.
    const ball = view.ball!
    const moving = clamp(2 * Math.hypot(ball.vx, ball.vy) / running.speed - 1, 0, 1)
    const estimate = moving ? near + moving * (nextTouch(view, pitch) - near) : near
    const evidence = estimate / (1 + 3 * ball.age)
    const gap = Math.max(0, view.tick - state.tick - 1) / TICK_HZ
    if (gap) state.confidence /= 1 + gap / .5
    // Allow roughly one step to recognise a change of possession. Close
    // calls shift the shape, but should not reverse assignments each tick.
    state.confidence += (evidence - state.confidence) / (.4 * TICK_HZ)
  }
  state.tick = view.tick
  if (Math.abs(state.confidence) > .12) state.attacking = state.confidence > 0
  return .5 + .5 * state.confidence
}

// A short shuffle can stay square to the ball. Over several strides open
// the hips towards the run, keeping the ball inside the moving view cone.
// When retreating almost directly away, keep the shoulder already turned.
export function runFacing(self: Runner, ball: Point, target: Point) {
  const look = angle(self, ball)
  const gap = distance(self, target)
  // The next plant still carries momentum. Look part of the way into the
  // intended turn, using about a step of attainable acceleration (m/s).
  const push = Math.min(1.8 / (gap || 1), .7)
  const x = self.vx + push * (target.x - self.x)
  const y = self.vy + push * (target.y - self.y)
  const stride = clamp((gap - 1) / 5, 0, 1)
  // Compare the two turns from the current stance. Near a run directly
  // away from the ball there are two possible leading shoulders. Measuring
  // from the ball instead would swap them as the bearing crosses behind.
  const relative = (heading: number) => atan2(sin(heading - self.facing), cos(heading - self.facing))
  const watch = relative(look)
  const run = relative(atan2(y, x))
  // Keep the ball within a head turn and peripheral vision (2.3 radians).
  const arc = run - watch
  let open = clamp(arc, -2.3, 2.3)
  if (Math.abs(arc) > Math.PI) {
    // The other shoulder becomes useful when the run goes behind us.
    // A sideways stride can hold its stance. Running backwards cannot.
    const change = Math.max(0, -cos(run))
    const other = clamp(atan2(sin(arc), cos(arc)), -2.3, 2.3)
    open += change * (other - open)
  }
  // While running, ask for a turn the next planted stride can follow.
  // At speed v, changing the velocity heading at w requires v*w m/s^2.
  const speed = Math.hypot(self.vx, self.vy)
  const rate = Math.min(running.turn, running.acceleration / (speed || 1))
  return self.facing + clamp((watch + open * stride) / approachTime, -rate, rate) / TICK_HZ
}

// Judge the space left behind a proposed step, even when currently the
// deepest player. Require two recent outfield tracks with a few strides
// of depth and someone near the vacated lane. A runner beyond that cover
// makes the step unsafe. All projections use just this player's tracks.
function protectedLane(view: Belief, sign: Direction, pitch: Ground, slot: number, lane: number) {
  const behind = Math.min(sign * view.ball!.x, slot) - 3
  const radius = pitch.boxWidth / 3
  let cover = 0, screen = Infinity, runner = Infinity
  for (const p of view.others) {
    if (p.keeper || p.age > .85) continue
    const x = sign * (p.x + .35 * p.vx)
    if (x > behind) continue
    const sameLane = Math.abs(sign * (p.y + .35 * p.vy) - lane) < radius
    if (p.team === view.self.team) {
      cover++
      if (sameLane) screen = Math.min(screen, x)
    } else if (sameLane) runner = Math.min(runner, x)
  }
  return cover >= 2 && screen < runner
}

// Assign no marks globally. Each defender can see a different race to
// the space a stride goal-side of a runner. A teammate already challenging
// the ball cannot also be relied on to cover a different passing lane.
function exposedRunner({ self, others, ball }: Belief, sign: Direction, depth: number, previous?: string) {
  const reach = 8 // metres, beyond this hold the block
  let nearest = reach
  let target: (Point & { id: string }) | undefined
  for (const p of others) {
    if (p.team === self.team || p.age >= .8 || sign * (p.x - ball!.x) >= 3) continue
    // A nearby teammate already has the carrier. Cover the next pass.
    if (distance(p, ball!) < 2 && others.some(q => q.team === self.team &&
      q.age < .6 && distance(q, ball!) < 4)) continue
    // Changing assignments costs about one stride. Prefer continuity
    // over swapping between equally close threats every observation.
    const following = previous === p.id
    const gap = distance(self, p) + 2 * p.age - (following ? 1.2 : 0)
    if (gap >= nearest) continue
    const lane = { x: p.x + .45 * p.vx - sign * 1.4, y: p.y + .45 * p.vy }
    const mine = arrival(self, lane)
    const covered = others.some(q => {
      if (q.team !== self.team || q.keeper || q.age > .6) return false
      if (distance(q, ball!) < 2 && distance(p, ball!) > 3) return false
      // Hand a runner leaving my zone to a deeper line only if I can
      // see someone goal-side in marking range. Keep a high outlet.
      if (depth - sign * lane.x > reach && sign * (q.x - lane.x) < 0 && distance(q, lane) < reach)
        return true
      // Otherwise require immediate cover.
      // Allow about two strides to close and one step of advantage.
      const theirs = arrival(q, lane) + .5 * q.age + (following ? .2 : 0)
      return theirs < .75 && theirs + .18 < mine
    })
    if (!covered) { target = { ...lane, id: p.id }; nearest = gap }
  }
  return target
}

// A second presser can shut an exit while a teammate deals with the
// carrier. Screen from this side of the ball, leaving space for the duel.
function passingLane({ self, others, ball }: Belief) {
  let best = 1.5 // seconds to step across the lane
  let screen: Point | undefined
  for (const p of others) {
    if (p.team === self.team || p.age > .6) continue
    const gap = distance(p, ball!)
    // Skip the immediate duel and distant options beyond a firm ground pass.
    if (gap < 4 || gap > 23) continue
    const part = Math.min(.7, 6 / gap)
    const lane = { x: ball!.x + (p.x - ball!.x) * part, y: ball!.y + (p.y - ball!.y) * part }
    const time = arrival(self, lane) + .5 * p.age
    if (time >= best) continue
    if (others.some(q => q.team === self.team && !q.keeper && q.age < .6 &&
      arrival(q, lane) + .5 * q.age < time)) continue
    best = time
    screen = lane
  }
  return screen
}

function support(view: Belief, role: Role, plan: Plan, sign: Direction, pitch: Ground, phase: Phase, offside: boolean): Intent {
  const { self, others, restart } = view
  const ball = view.ball!
  if (self.keeper) return guard(view, sign, pitch)
  const half = pitch.length / 2, side = pitch.width / 2
  let ally = distance(self, ball), enemy = Infinity, cover = 0
  let mark: Belief['others'][number] | undefined
  let nearest = Infinity
  for (const p of others) {
    // Roughly walking speed times age for a lost track, in metres.
    const reach = distance(p, ball) + 2 * p.age
    if (p.team === self.team) {
      ally = Math.min(ally, reach)
      if (!p.keeper && sign * (p.x - self.x) < -1 && distance(p, self) < 16 && p.age < .6) cover++
    } else {
      enemy = Math.min(enemy, reach)
      const gap = distance(self, p) + 2 * p.age
      if (gap < nearest && p.age < .8) { nearest = gap; mark = p }
    }
  }
  const previous = phase.tick === view.tick - 1 && !restart ? phase.marking : undefined
  if (phase.tick !== view.tick - 1 || restart) {
    phase.offer = undefined
    phase.offset = undefined
  }
  phase.marking = undefined
  const weight = readControl(phase, view, ally, enemy, pitch)
  const attacking = phase.attacking
  const kickoff = restart?.kind === 'kickoff'
  const anchor = (axis: 0 | 1, slot = role) => kickoff ? slot.home[axis]
    : slot.defend[axis] + weight * (slot.attack[axis] - slot.defend[axis])
  const forward = sign * ball.x
  const back = ['back', 'invert', 'overlap', 'pivot'].includes(role.duty)
  // Anchor the block around play, with less displacement for the last line.
  const slide = back ? .54 : .7
  let x = anchor(0) * half + (kickoff ? 0 : slide * forward + plan.line)
  let y = anchor(1) * side * (kickoff ? 1 : plan.width)
  if (!kickoff) y += (1 - weight) * .36 * (ball.y * sign - y)
  // A positional instruction defines an area. Aim at the near edge, not
  // the centre on every tick. A marked player needs closer attention.
  let tolerance = restart ? 0 : 2
  let action: Intent['action'] = attacking ? 'support' : 'cover'
  let reason = attacking ? 'Offer a passing angle from my role.' : 'Stay goal-side and screen the central lane.'
  if (role.duty === 'invert' && !kickoff) {
    const lane = role.defend[1] * side
    const safe = attacking && (enemy >= 4 || forward > 0) && protectedLane(view, sign, pitch, x, lane)
    // Do not sprint back when a covering teammate drops out of sight
    // for one sample. Ease between the covering line and the pivot slot.
    phase.release += ((safe ? 1 : 0) - phase.release) / (.5 * TICK_HZ)
    const backs = plan.roles.filter(r => r.duty === 'back')
    const base = backs.length ? backs.reduce((sum, r) => sum + r.attack[0], 0) / backs.length : role.defend[0]
    x += (1 - phase.release) * weight * half * (base - role.attack[0])
    y += (1 - phase.release) * weight * (lane - y)
    if (attacking) reason = phase.release > .5
      ? 'Step alongside the pivot with cover behind the lane.'
      : 'Hold the back line until the inside lane is safe.'
  }
  if (kickoff) {
    phase.release = 0
    reason = 'Return to my own half and leave room for kickoff.'
    x = Math.min(x, -.8)
    if (!attacking && Math.hypot(x, y) < pitch.circle + .7) x = -pitch.circle - .7
  } else if (attacking) {
    if (role.duty === 'wing' || role.duty === 'overlap') reason = 'Keep the outside lane available for a switch.'
    if (role.duty === 'nine' || role.duty === 'inside') reason = 'Occupy the last line and threaten space beyond it.'
    if (role.duty === 'pivot' || role.duty === 'eight' || role.duty === 'false-nine') {
      x -= plan.support
      y += .22 * (ball.y * sign - y)
      reason = role.duty === 'false-nine' ? 'Drop into the space between lines.' : 'Show between opponents for a short exit.'
    }
    // Wait a stride onside while a teammate is preparing the pass.
    // Once the ball is away, let the usual pursuit and runs take over.
    const travelling = sign * ball.vx > 3 && ally > 2
    const line = offside && !travelling ? readLine(view, sign) : undefined
    // If space ahead of the block is short, fit the forward part of
    // the formation into it. Clamping everyone separately puts a deeper
    // outlet level with the last runner. Keep the coach's drop in metres.
    const depth = anchor(0)
    if (depth > 0) {
      const room = Math.max(0, (line ?? half) - 1 - slide * forward - plan.line)
      let front = depth
      for (const slot of plan.roles) front = Math.max(front, anchor(0, slot))
      x -= depth * Math.max(0, half - room / front)
    }
    if (line !== undefined && x > line - 1) {
      x = line - 1
      tolerance = .6
      reason = 'Check my run against the defenders I can see before the pass.'
    }
    if (!travelling && !restart && ally < 3 && ball.age <= .45) {
      const anchor = { x: sign * x, y: sign * y }
      const offer = phase.offer
      if (!offer || view.tick >= offer.until || distance(anchor, offer) > 8)
        phase.offer = opening(view, anchor, sign, pitch, line, offer)
    } else phase.offer = undefined
    // Ease a change of angle over a step. A fleeting loss of sight must
    // not call the runner all the way back to the centre of the role.
    const offset = phase.offset ??= { x: 0, y: 0 }
    const away = mark && nearest < 4 ? sign * clamp((self.y - mark.y) * 1.5, -3, 3) : 0
    const dx = phase.offer ? sign * phase.offer.x - x : 0
    const dy = phase.offer ? sign * phase.offer.y - y : away
    offset.x += (dx - offset.x) / (.3 * TICK_HZ)
    offset.y += (dy - offset.y) / (.3 * TICK_HZ)
    x += offset.x
    y += offset.y
    if (line !== undefined) x = Math.min(x, line - 1)
    if (phase.offer) {
      tolerance = .7
      reason = 'Move across the screen to open a passing angle.'
    }
  } else {
    phase.offer = undefined
    phase.offset = undefined
    const gap = distance(self, ball)
    const screen = !restart && cover && gap < 4 + 9 * plan.press && enemy < 3.5 && passingLane(view)
    if (screen) {
      x = screen.x * sign
      y = screen.y * sign
      tolerance = .45
      action = 'press'
      reason = 'Screen a nearby passing lane with a teammate covering behind me.'
    } else {
      const lane = exposedRunner(view, sign, x, previous)
      if (lane) {
        phase.marking = lane.id
        x = Math.min(x + 4, sign * lane.x)
        y = sign * lane.y
        tolerance = .6
        reason = 'Track the runner on the goal side of the passing lane.'
      }
    }
  }
  const target = { x: sign * clamp(x, -half + 1, half - 1), y: sign * clamp(y, -side + 1, side - 1) }
  const gap = distance(self, target)
  if (gap <= tolerance) {
    target.x = self.x
    target.y = self.y
  } else {
    target.x += (self.x - target.x) * tolerance / gap
    target.y += (self.y - target.y) * tolerance / gap
  }
  target.x = clamp(target.x, -half + 1, half - 1)
  target.y = clamp(target.y, -side + 1, side - 1)
  const facing = runFacing(self, ball, target)
  return { action, target, facing, swing: 0, reason }
}

// The lost ball is no longer an input. Stepping sideways can open the
// sight line behind an opponent. Keep a world target for the step so that
// turning to search does not turn the run into a tight circle.
function makeSearch(pitch: Ground) {
  let step: { start: number, last: number, facing: number, target: Point } | undefined
  return ({ self, tick, gaze }: Belief): Intent => {
    if (!step || tick !== step.last + 1 || tick - step.start >= TICK_HZ) {
      const facing = gaze ?? self.facing
      const lateral = (side: number) => ({
        x: clamp(self.x - side * sin(facing), 1 - pitch.length / 2, pitch.length / 2 - 1),
        y: clamp(self.y + side * cos(facing), 1 - pitch.width / 2, pitch.width / 2 - 1)
      })
      // About two strides. Stay in the field even when close to a line.
      const sign = self.vy * cos(facing) - self.vx * sin(facing) < 0 ? -1 : 1
      const first = lateral(sign * 2.5)
      const target = distance(first, self) < 1.5 ? lateral(-sign * 2.5) : first
      step = { start: tick, last: tick, facing, target }
    }
    step.last = tick
    const pan = clamp(2 * (tick - step.start) / TICK_HZ - 1, 0, 1)
    return { action: 'scan', target: step.target, facing: step.facing + pan * Math.PI * .65,
      swing: 0, reason: 'Step clear and look around for the ball.' }
  }
}

// A role sets priorities. The common brain still chooses, turns, approaches,
// winds up and receives. The same effective boot and ball solver decide contact.
export function squadBrain(team: Team, home: Direction, pitch: Ground, plan: Plan,
  abilities: ReadonlyMap<number, Ability>, observe?: Observe, offside = true, tune?: Tune,
  body?: (id: string) => Boot | undefined): Brain {
  const sign = attacks(team, home)
  const roles = new Map(plan.roles.map(r => [r.number, r]))
  function contest(view: Belief, p: Runner) {
    const b = view.ball!
    if (p.id !== view.self.id && screened(p, b, pitch)) return false
    if (!p.keeper) return true
    const goalDistance = pitch.length / 2 + sign * b.x
    // Challenge close to goal, or when the observed ball is entering that area.
    return (goalDistance < 13 && Math.abs(b.y) < 16) || distance(p, b) < 3
      || (sign * b.vx < -4 && goalDistance < 20 && Math.abs(b.y) < pitch.goalWidth)
  }
  return () => {
    let decide: ReturnType<Brain>
    return sight => {
      if (!decide) {
        const role = roles.get(sight.self.number)!
        const profile = abilities.get(role.number)
        const phase: Phase = { tick: sight.tick, confidence: 0, attacking: false, release: 0 }
        const shape: Support = view => {
          const intent = support(view, role, plan, sign, pitch, phase, offside)
          const r = view.restart
          if (r && r.team !== team) {
            // Get clear before marking. An opponent changing direction on
            // the other side of the spot must not draw us back across it.
            const clear = retreat(r, view.self, pitch, home, .8) ?? retreat(r, intent.target, pitch, home, .8)
            if (clear) return { ...intent, target: clear, facing: runFacing(view.self, r.spot, clear),
              reason: 'Leave the required distance and cover the restart.' }
          }
          return intent
        }
        const options: BrainOptions = {
          pitch, homeDirection: home, ...profile, contest, offside, estimateTouches: true,
          closeDown: view => closeDown(view, sign, pitch, plan),
          timedRoutes: true, search: makeSearch(pitch), record: observe,
          // Roughly 3 m around the ball at a sidestep plus time to settle.
          restartSetup: 1.5,
          attention(view, action) {
            if (action === 'press') return checkCover(view, sign, pitch, phase)
            if (action === 'receive') return checkShoulder(view, sign, pitch)
            if (action === 'chase') return lookInside(view, sign, pitch)
            if (action === 'support' || action === 'cover') return trackBall(view, action)
          },
          value(view, option, { base, metres, arrival, seconds, receiver }) {
            if (option.action === 'shoot') return base + .18 * Math.min(metres, 20)
            if (!receiver) return base
            const advance = progress(view.ball!, arrival, sign, pitch)
            // Look one stride beyond reception. Reward room for a next
            // action, leaving the risk along the pass to the common brain.
            const next = { x: arrival.x + sign * 3, y: arrival.y }
            let free = 6
            for (const p of view.others) {
              if (p.team === team) continue
              free = Math.min(free, distance(next, p) + 2 * p.age)
            }
            const room = clamp((free - 2) / 4, 0, 1)
            // Price a second in transit at a few metres of progress. The
            // carrier's urgency already reduces the value of another touch.
            const gain = clamp(advance, -10, 18) * (.09 + .15 * plan.direct)
            return 1.4 + (1.75 - 1.2 * plan.direct) * room + gain - .48 * seconds
              - .5 * Math.max(0, metres - 30) + (view.restart ? 1 : 0) - 2 * receiver.age
          }
        }
        const id = sight.self.id
        const built = tune ? tune(shape, options, { role, team, sign, plan, boot: () => body?.(id) }) : { support: shape, options }
        decide = makeBrain(built.support, built.options)()
        if ('wrap' in built && built.wrap) decide = built.wrap(decide)
      }
      return decide(sight)
    }
  }
}
