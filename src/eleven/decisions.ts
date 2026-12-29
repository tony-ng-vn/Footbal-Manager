import { TICK_HZ } from '../types.ts'
import { postDeflection } from '../small-match/rules/frame.ts'
import { angle, atan2, sin, cos, wrap } from '../small-match/angles.ts'
import { arrival, observedArrival, observedGap, receptionTime, spaceNear } from '../small-match/perception/reach.ts'
import { roll } from '../small-match/perception/sight.ts'
import { readLine } from '../small-match/perception/line.ts'
import { bindFixedBenefits, periodPursuit, pursuit, pursuitSeconds, roleBrain, type RolePolicy } from '../small-match/player.ts'
import { attacks, retreat } from '../small-match/rules/boundary.ts'
import { OFFSET, between, approachTime, canPlay, distance, inside, limit, bodyRadius, bootRadius, limits, running } from '../small-match/model.ts'
import type { Belief, Brain, Direction, Intent, Point, Race, Runner, Support, Team } from '../small-match/model.ts'
import { regulation, type Ground } from './formation.ts'
import { opening } from './offers.ts'
import type { Plan, Role } from './coaching.ts'

const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(x, high))
export type Ability = { peripheral: number, lead: number }
export type Observe = (belief: Belief, intent: Intent) => void
export type BrainOptions = ReturnType<RolePolicy>['options']
// Tune one player before construction. The sensor and physical constraints stay shared.
export type Tune = (support: Support, options: BrainOptions,
  player: { role: Role, team: Team, sign: Direction, plan: Plan }) => { support: Support, options: BrainOptions }

// Near goal, gaining the angle visible from the box edge is worth one box depth.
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

function attention({ self, ball, justTouched, tick }: Belief, action: Intent['action'],
  sign: Direction, pitch: Ground, phase: Phase) {
  if (!ball) return
  if (action === 'support' || action === 'cover') return angle(self, ball)
  if (action !== 'receive' && action !== 'chase' && action !== 'press') return
  const look = angle(self, ball)
  const glance = 75 * Math.PI / 180
  if (action === 'receive') {
    // Leave time to look back at the incoming pass.
    if (ball.age) return
    const remaining = receptionTime(self, ball, Math.hypot(ball.vx, ball.vy))
    if (remaining < .25 || remaining > .8) return
    const turn = wrap(angle(self, { x: sign * pitch.length / 2, y: 0 }) - look)
    if (Math.abs(turn) < Math.PI / 2) return
    return look + Math.sign(turn) * glance
  }
  const gap = distance(self, ball)
  if (action === 'press') {
    // Check cover behind us for the first 0.2 s of each second.
    if (ball.age || gap < 1.6 || gap > 6) return look
    if (phase.glance === undefined || tick - phase.glance >= TICK_HZ) phase.glance = tick
    if (tick - phase.glance >= .2 * TICK_HZ) return look
  } else if (!justTouched || ball.age || gap > 2.5) return
  const direction = action === 'press' ? -sign : sign
  const ahead = Math.min(9, pitch.length / 2 - direction * self.x)
  return look + limit(wrap(atan2(-self.y, direction * ahead) - look), action === 'press' ? glance : Math.PI / 3)
}

function projectedCrossing(ball: NonNullable<Belief['ball']>, sign: Direction, pitch: Ground) {
  if (ball.age || sign * ball.vx >= 0) return
  const goal = -sign * pitch.length / 2
  const end = roll(ball, pursuitSeconds)
  if (sign * (end.x - goal) >= 0) return
  return ball.y + (goal - ball.x) * ball.vy / ball.vx
}

function guard({ self, ball, restart }: Belief, sign: Direction, pitch: Ground,
  crossing = restart ? undefined : projectedCrossing(ball!, sign, pitch)): Intent {
  const goal = -sign * pitch.length / 2
  const depth = Math.max(0, sign * (ball!.x - goal))
  const range = Math.hypot(depth, ball!.y)
  const step = clamp(range * .2, 1.1, 10)
  // Cover a shot behind a teammate without crowding their challenge.
  const shot = crossing !== undefined && Math.abs(crossing) <= pitch.goalWidth / 2
  const mark = step * depth / (range || 1)
  const x = goal + sign * (shot ? Math.min(mark, Math.max(1.1, sign * (self.x - goal))) : mark)
  const y = shot ? crossing + (x - goal) * ball!.vy / ball!.vx : step * ball!.y / (range || 1)
  const target = { x, y: clamp(y, -pitch.goalWidth * .45, pitch.goalWidth * .45) }
  return { action: 'cover', facing: angle(self, ball!), target, swing: 0,
    reason: restart ? 'Stay between the restart and the goal.' : shot
      ? 'Cover the shot path behind the challenge.' : 'Narrow the angle while keeping the goal covered.' }
}

// Both the planted body and the boot must clear the post.
function screened(p: Runner, ball: Point, pitch: Ground) {
  const dx = ball.x - p.x, dy = ball.y - p.y
  const range = limits(p).speed * approachTime + OFFSET
  if (Math.abs(dx) > range || Math.abs(dy) > range) return
  const length = Math.hypot(dx, dy)
  if (length > OFFSET) {
    const stance = { x: ball.x - dx * OFFSET / length, y: ball.y - dy * OFFSET / length }
    const block = postDeflection(p, stance, bodyRadius, pitch)
    if (block) return block
  }
  return postDeflection(p, ball, bootRadius, pitch)
}

type Seen = Belief['others'][number]

// Each assessment rejects ties before checking cover, so sighting order breaks ties.
function pickOpponent<T>({ self, others }: Belief, limit: number,
  assess: (p: Seen, best: number) => { cost: number, target: T } | undefined) {
  let best: { cost: number, target: T } | undefined
  for (const p of others) {
    if (p.team !== self.team) best = assess(p, best?.cost ?? limit) ?? best
  }
  return best?.target
}

// Brake goal-side of a carrier, leaving loose touches to the interception race.
function closeDown(view: Belief, sign: Direction, pitch: Ground, plan: Plan): Intent | undefined {
  const { self, others, ball } = view
  if (!ball || ball.age > .25) return
  const obstruction = screened(self, ball, pitch)
  if (obstruction) {
    const normal = atan2(obstruction.y, obstruction.x)
    const turn = obstruction.x * (ball.y - self.y) - obstruction.y * (ball.x - self.x)
    const tangent = normal + (turn < 0 ? -1 : 1) * Math.PI / 2
    return { action: 'chase', facing: angle(self, ball), swing: 0,
      target: { x: self.x + OFFSET * cos(tangent), y: self.y + OFFSET * sin(tangent) },
      reason: 'Step around the upright to reach the ball.' }
  }
  if (self.keeper) {
    const y = projectedCrossing(ball, sign, pitch)
    // Measure clearance perpendicular to the path so glancing crosses remain dangerous.
    if (y === undefined) return
    const clearance = (Math.abs(y) - pitch.goalWidth / 2) * Math.abs(ball.vx) / Math.hypot(ball.vx, ball.vy)
    if (clearance <= .9) return
    const race = pursuit(ball, pitch)
    if (others.some(p => p.team !== self.team && p.age <= .6 && !race(p).exitsFirst)) return
    return { ...guard(view, sign, pitch, y), reason: 'Let the ball run wide and guard against a late touch.' }
  }
  const gap = distance(self, ball)
  // A touch travelling beyond the next plant is loose.
  const step = .25
  const next = roll(ball, step)
  const carrier = pickOpponent(view, Infinity, (p, nearest) => {
    if (!canPlay(view, p) || p.age > .35) return
    const reach = observedGap(p, ball)
    if (reach >= nearest) return
    const future = Math.hypot(next.x - p.x - p.vx * step, next.y - p.y - p.vy * step)
    // Without shared motion, require a head start and time to turn back to the ball.
    const dribbling = !view.justTouched && reach + .1 < gap && future < 1.1 && ball.vx * p.vx + ball.vy * p.vy > 1
    if (!dribbling) {
      if (reach >= Math.min(1.5, gap - .45) || future >= 1.6) return
      const turn = angle(p, next) - p.facing
      const seconds = Math.abs(wrap(turn)) / running.turn
      if (seconds > arrival(self, next) + p.age) return
    }
    if (!screened(p, ball, pitch)) return { cost: reach, target: p }
  })
  if (!carrier) return
  const dx = -sign * pitch.length / 2 - next.x, dy = -next.y
  const range = Math.hypot(dx, dy)
  if (range < pitch.goalWidth) return
  const ux = dx / range, uy = dy / range
  // Look for cover one second of sprinting down the inside channel.
  const lane = { x: next.x + ux * running.speed, y: next.y + uy * running.speed }
  const danger = arrival(carrier, lane)
  const covered = others.some(p => p.team === self.team && !p.keeper && p.age <= .6 &&
    (p.x - self.x) * ux + (p.y - self.y) * uy > 1 && observedArrival(p, lane) <= danger)
  // Allow one to two steps to react to relative motion.
  const vx = carrier.vx - self.vx, vy = carrier.vy - self.vy
  const escape = Math.hypot(Math.max(0, vx * ux + vy * uy), vx * uy - vy * ux)
  const reaction = step * (2 - plan.press)
  // Cover limits the reserve to acceleration distance. The touchline caps either escape.
  const stride = running.speed * reaction
  const outside = Math.max(0, pitch.width / 2 - Math.abs(next.y) - stride)
  const allowance = covered ? .5 * running.acceleration * reaction ** 2 : stride
  const reserve = Math.min(.4 * outside, allowance)
  const buffer = Math.max(reserve, Math.min(stride, escape * reaction))
  const cushion = .9 + buffer
  const space = Math.min(range * .15, cushion)
  const target = { x: next.x + ux * space, y: next.y + uy * space }
  return { action: 'press', facing: runFacing(self, ball, target), target, swing: 0,
    reason: space === cushion && buffer < allowance ? 'Use the touchline to close from inside.'
      : covered ? 'Close the carrier with cover inside.' : 'Stay goal-side and wait for a loose touch.' }
}

// Decay confidence across gaps in this player's observations.
type Phase = {
  tick: number, confidence: number, attacking: boolean, release: number, marking?: string, glance?: number,
  offer?: ReturnType<typeof opening>, offset?: Point
}

// Either axis bounds the distance from below. Age can only increase a normal
// sighting's gap. Keep ties and unusual ages on the exact path.
function controlGap(p: Seen, point: Point, range: number) {
  if (p.age >= 0 && Math.max(Math.abs(point.x - p.x), Math.abs(point.y - p.y)) > range) return Infinity
  return observedGap(p, point)
}

// Judge proximity and the race for a moving ball from the same private sightings.
function readControl(state: Phase, view: Belief, pitch: Ground, race?: Race) {
  const { self, others, restart } = view
  const ball = view.ball!, us = self.team, them = 1 - us
  const moving = restart ? 0 : clamp(2 * Math.hypot(ball.vx, ball.vy) / running.speed - 1, 0, 1)
  // Pad the roll corridor by a full sprint through the tie margin plus a metre of reach.
  const lead = .4
  // Only the observer knows their own speed limit. Other runners use the reference speed.
  const radius = Math.max(running.speed, limits(self).speed) * (pursuitSeconds + lead) + 1
  const end = moving ? roll(ball, pursuitSeconds) : ball
  const left = Math.min(ball.x, end.x) - radius, right = Math.max(ball.x, end.x) + radius
  const low = Math.min(ball.y, end.y) - radius, high = Math.max(ball.y, end.y) + radius
  // Proximity fades to zero at six metres and a two-metre advantage saturates it.
  // Nearby includes restricted players and is only tested out to four metres.
  const range = 6, advantage = 2
  const nearby = [Infinity, Infinity], eligible = [range + advantage, range + advantage], times = [Infinity, Infinity]
  function check(p: Runner, age: number, gap: number) {
    nearby[p.team] = Math.min(nearby[p.team], gap)
    if (!canPlay(view, p)) return
    eligible[p.team] = Math.min(eligible[p.team], gap)
    if (!moving || p.x < left || p.x > right || p.y < low || p.y > high) return
    race ??= pursuit(ball, pitch)
    const reach = race(p)
    if (!reach.exitsFirst) times[p.team] = Math.min(times[p.team], reach.time + .5 * age)
  }
  const gapToBall = distance(self, ball)
  check(self, 0, gapToBall)
  let mark: Seen | undefined, nearest = 4
  for (const p of others) {
    // A closer eligible player also counts as nearby. Still race every contender.
    check(p, p.age, controlGap(p, ball, eligible[p.team]))
    if (p.team === us || p.age >= .8) continue
    const gap = controlGap(p, self, nearest)
    if (gap < nearest) { nearest = gap; mark = p }
  }

  if (restart) state.confidence = restart.team === us ? 1 : -1
  else {
    const first = Math.min(times[us], times[them])
    const next = first >= pursuitSeconds ? 0
      : limit((times[them] - times[us]) / lead, 1) * Math.min(1, pursuitSeconds - first)
    const proximity = clamp((range - Math.min(eligible[us], eligible[them])) / 4, 0, 1)
    const near = proximity ? limit((eligible[them] - eligible[us]) / advantage, 1) * proximity : 0
    // As the ball speeds up, switch from proximity to the race for the next touch.
    const estimate = near + moving * (next - near)
    const evidence = estimate / (1 + 3 * ball.age)
    const gap = Math.max(0, view.tick - state.tick - 1) / TICK_HZ
    if (gap) state.confidence /= 1 + gap / .5
    // Smooth over one step to avoid reversing assignments on every close call.
    state.confidence += (evidence - state.confidence) / (.4 * TICK_HZ)
  }
  state.tick = view.tick
  if (Math.abs(state.confidence) > .12) state.attacking = state.confidence > 0
  return { weight: .5 + .5 * state.confidence, ally: nearby[us], enemy: nearby[them], gapToBall, mark }
}

// Stay square for a shuffle and open towards the run over longer distances.
export function runFacing(self: Runner, ball: Point, target: Point) {
  const look = angle(self, ball)
  const gap = distance(self, target)
  const push = Math.min(1.8 / (gap || 1), .7)
  const x = self.vx + push * (target.x - self.x)
  const y = self.vy + push * (target.y - self.y)
  const stride = clamp((gap - 1) / 5, 0, 1)
  // Measure both turns from the stance to avoid swapping shoulders as the ball passes behind.
  const relative = (heading: number) => wrap(heading - self.facing)
  const watch = relative(look)
  const run = relative(atan2(y, x))
  // Keep the ball within a head turn and peripheral vision (2.3 radians).
  const arc = run - watch
  let open = limit(arc, 2.3)
  if (Math.abs(arc) > Math.PI) {
    // Blend towards the other shoulder when running backwards.
    const change = Math.max(0, -cos(run))
    const other = limit(wrap(arc), 2.3)
    open += change * (other - open)
  }
  // At speed v a turn at w radians/s requires lateral acceleration v*w.
  const speed = Math.hypot(self.vx, self.vy)
  const body = limits(self)
  const rate = Math.min(body.turn, body.acceleration / (speed || 1))
  return self.facing + limit((watch + open * stride) / approachTime, rate) / TICK_HZ
}

// Stepping inside requires two covering players and a screen goal-side of any runner in the lane.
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

// Each defender judges cover from their own sightings. A challenger cannot also mark a runner.
function exposedRunner(view: Belief, sign: Direction, depth: number, previous?: string) {
  const { self, others, ball } = view
  const reach = 8 // metres, beyond this hold the block
  return pickOpponent(view, reach, (p, nearest) => {
    if (p.age >= .8 || sign * (p.x - ball!.x) >= 3) return
    // Switch marks only for an advantage of about one stride.
    const following = previous === p.id
    const gap = observedGap(p, self) - (following ? 1.2 : 0)
    if (gap >= nearest) return
    const gapToBall = distance(p, ball!)
    if (gapToBall < 2 && others.some(q => q.team === self.team &&
      q.age < .6 && distance(q, ball!) < 4)) return
    const lane = { x: p.x + .45 * p.vx - sign * 1.4, y: p.y + .45 * p.vy }
    const mine = arrival(self, lane)
    const covered = others.some(q => {
      if (q.team !== self.team || q.keeper || q.age > .6) return false
      if (gapToBall > 3 && distance(q, ball!) < 2) return false
      // Hand off a deep run only to a visible defender within marking range.
      if (depth - sign * lane.x > reach && sign * (q.x - lane.x) < 0 && distance(q, lane) < reach)
        return true
      const theirs = observedArrival(q, lane) + (following ? .2 : 0)
      return theirs < .75 && theirs + .18 < mine
    })
    if (!covered) return { cost: gap, target: { ...lane, id: p.id } }
  })
}

// The second presser has 1.5 seconds to screen an outlet without crowding the duel.
function passingLane(view: Belief) {
  const { self, others, ball } = view
  return pickOpponent(view, 1.5, (p, best) => {
    if (p.age > .6) return
    const gap = distance(p, ball!)
    if (gap < 4 || gap > 23) return
    const part = Math.min(.7, 6 / gap)
    const lane = between(ball!, p, part)
    const time = arrival(self, lane) + .5 * p.age
    if (time >= best || others.some(q => q.team === self.team && !q.keeper && q.age < .6 &&
      observedArrival(q, lane) < time)) return
    return { cost: time, target: lane }
  })
}

function support(view: Belief, role: Role, plan: Plan, sign: Direction, pitch: Ground, phase: Phase, offside: boolean,
  race?: Race): Intent {
  const { self, others, restart } = view
  const ball = view.ball!
  if (self.keeper) return guard(view, sign, pitch)
  const half = pitch.length / 2, side = pitch.width / 2
  const continuing = phase.tick === view.tick - 1 && !restart
  const previous = continuing ? phase.marking : undefined
  phase.marking = undefined
  const { weight, ally, enemy, gapToBall, mark } = readControl(phase, view, pitch, race)
  const attacking = phase.attacking
  if (!continuing || !attacking) phase.offer = phase.offset = undefined
  const kickoff = restart?.kind === 'kickoff'
  const anchor = (axis: 0 | 1, slot = role) => kickoff ? slot.home[axis]
    : slot.defend[axis] + weight * (slot.attack[axis] - slot.defend[axis])
  const forward = sign * ball.x
  const back = ['back', 'invert', 'overlap', 'pivot'].includes(role.duty)
  const slide = back ? .54 : .7
  let x = anchor(0) * half + (kickoff ? 0 : slide * forward + plan.line)
  let y = anchor(1) * side * (kickoff ? 1 : plan.width)
  if (!kickoff) y += (1 - weight) * .36 * (ball.y * sign - y)
  // Aim for the near edge of the role to avoid chasing small changes of position.
  let tolerance = restart ? 0 : 2
  let reason = attacking ? 'Offer a passing angle from my role.' : 'Stay goal-side and screen the central lane.'
  if (role.duty === 'invert' && !kickoff) {
    const lane = role.defend[1] * side
    const safe = attacking && (enemy >= 4 || forward > 0) && protectedLane(view, sign, pitch, x, lane)
    // Ease back into line across brief gaps in sight.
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
    // Leave a stride onside until the pass is away.
    const travelling = sign * ball.vx > 3 && ally > 2
    const line = offside && !travelling ? readLine(view, sign) : undefined
    // Compress the forward roles proportionally to preserve their stagger.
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
    phase.offer = !travelling && !restart && ally < 3
      ? opening(view, { x: sign * x, y: sign * y }, sign, pitch, line, phase.offer) : undefined
    // Ease changes of passing angle over one step.
    const offset = phase.offset ??= { x: 0, y: 0 }
    const dx = phase.offer ? sign * phase.offer.x - x : 0
    const dy = phase.offer ? sign * phase.offer.y - y : mark ? sign * limit((self.y - mark.y) * 1.5, 3) : 0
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
    const screen = !restart && gapToBall < 4 + 9 * plan.press && enemy < 3.5 &&
      others.some(p => p.team === self.team && !p.keeper && p.age < .6 && sign * (p.x - self.x) < -1 &&
        distance(p, self) < 16) && passingLane(view)
    if (screen) return position(screen, .45, 'press', 'Screen a nearby passing lane with a teammate covering behind me.')
    const lane = exposedRunner(view, sign, x, previous)
    if (lane) {
      phase.marking = lane.id
      return position({ x: sign * Math.min(x + 4, sign * lane.x), y: lane.y }, .6, 'cover',
        'Track the runner on the goal side of the passing lane.')
    }
  }
  return position({ x: sign * x, y: sign * y }, tolerance, attacking ? 'support' : 'cover', reason)

  function position(point: Point, radius: number, action: Intent['action'], reason: string): Intent {
    const centre = inside(point, pitch, 1)
    const gap = distance(self, centre)
    const target = inside(gap <= radius ? self : {
      x: centre.x + (self.x - centre.x) * radius / gap,
      y: centre.y + (self.y - centre.y) * radius / gap,
    }, pitch, 1)
    return { action, target, facing: runFacing(self, ball, target), swing: 0, reason }
  }
}

// Step sideways to clear an obstruction before panning for the lost ball.
function makeSearch(pitch: Ground) {
  let step: { start: number, last: number, facing: number, target: Point } | undefined
  return ({ self, tick, gaze }: Belief): Intent => {
    if (!step || tick !== step.last + 1 || tick - step.start >= TICK_HZ) {
      const facing = gaze ?? self.facing
      const lateral = (side: number) => inside({
        x: self.x - side * sin(facing), y: self.y + side * cos(facing)
      }, pitch, 1)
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

export function squadBrain(...args: Parameters<typeof squadPolicy>): Brain {
  return roleBrain(squadPolicy(...args))
}

function fixedBenefit(action: 'carry' | 'shoot' | 'pass', base: number, metres: number) {
  return action === 'shoot' ? base + .18 * Math.min(metres, 20) : base
}

/** @internal Only untuned teams use the period's private optimizations. */
export function periodDefaults(pitch: Ground) {
  // Reordering forecasts must not change the reads of a dynamic pitch.
  const stable = Object.isFrozen(pitch) && Object.keys(regulation)
    .every(key => typeof Object.getOwnPropertyDescriptor(pitch, key)?.value === 'number')
  return { fixedPitch: stable ? pitch : undefined, share: periodPursuit(pitch) }
}

export function squadPolicy(team: Team, home: Direction, pitch: Ground, plan: Plan,
  abilities: ReadonlyMap<number, Ability>, observe?: Observe, offside = true, tune?: Tune,
  defaults?: ReturnType<typeof periodDefaults>): RolePolicy {
  const sign = attacks(team, home)
  const roles = new Map(plan.roles.map(r => [r.number, r]))
  function contest(view: Belief, p: Runner) {
    const b = view.ball!
    if (p.id !== view.self.id && screened(p, b, pitch)) return false
    if (!p.keeper) return true
    const goalDistance = pitch.length / 2 + sign * b.x
    return (goalDistance < 13 && Math.abs(b.y) < 16) || distance(p, b) < 3
      || (sign * b.vx < -4 && goalDistance < 20 && Math.abs(b.y) < pitch.goalWidth)
  }
  return (number, tick) => {
    const role = roles.get(number)!
    const profile = abilities.get(role.number)
    const phase: Phase = { tick, confidence: 0, attacking: false, release: 0 }
    const shape: Support = (view, race) => {
      const intent = support(view, role, plan, sign, pitch, phase, offside, race)
      const r = view.restart
      if (r && r.team !== team) {
        // Clear the restart distance before marking.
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
      restartSetup: 1.5,
      attention: (view, action) => attention(view, action, sign, pitch, phase),
      value(view, option, { base, metres, arrival, seconds, receiver }) {
        if (option.action === 'shoot' || !receiver) return fixedBenefit(option.action, base, metres)
        const advance = progress(view.ball!, arrival, sign, pitch)
        // Reward room one stride after reception. The pass already pays for interception risk.
        const next = { x: arrival.x + sign * 3, y: arrival.y }
        const free = spaceNear(view.others, team ? 0 : 1, next, 6)
        const room = clamp((free - 2) / 4, 0, 1)
        // Charge transit time separately from the approach.
        const gain = clamp(advance, -10, 18) * (.09 + .15 * plan.direct)
        return 1.4 + (1.75 - 1.2 * plan.direct) * room + gain - .48 * seconds
          - .5 * Math.max(0, metres - 30) + (view.restart ? 1 : 0) - 2 * receiver.age
      }
    }
    if (tune) return tune(shape, options, { role, team, sign, plan })
    if (defaults?.fixedPitch === pitch && options.pitch === pitch) bindFixedBenefits(options, fixedBenefit)
    return defaults?.share?.(shape, options) ?? { support: shape, options }
  }
}
