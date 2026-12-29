import { block, type Surface } from '../keeper.ts'
import { sin, cos } from '../angles.ts'
import { advance } from '../turf.ts'
import { bootAt, forecastMotor, motor } from '../movement.ts'
import { bootCrossing, impact, passive } from '../../physics/strike.ts'
import { axes, copyBall, magnitude, dryPitch, DT, RADIUS, type Ball, type Vec } from '../../physics/types.ts'
import { between, limits, substeps, swingLimit, contactDistance, field as small, type Pitch, type MarkedPitch, type Direction, type Boot, type Intent, type Point, type Restart, type Runner, type Team } from '../model.ts'
import { bootHeight, give, recoil, separated, type Ankles } from '../ankle.ts'
import { coupled, type Constraint } from './compression.ts'
import { frameImpact, supportFaces, type FrameHit } from './frame.ts'
import { firstExit, type Exit } from './boundary.ts'

type Save = 'catch' | 'parry' | 'torso'
type Contact = {
  save?: Save
  // Simultaneous impulses share the state immediately before impact.
  incident: Ball
  prepared: boolean
  index: number
  fraction: number
  kind: 'touch' | 'strike'
  position: Point
  speed: number
}
type Step = { caught?: number, ball: Ball, contacts: Contact[], exit?: Exit, frameHits?: (FrameHit & { touching: number[] })[] }
type Feet = { surfaces?: Surface[], start: Boot[], end: Boot[], spent: Set<number>, ankles?: Ankles }

function advanceFree(ball: Ball, duration: number) {
  advance(ball, dryPitch, duration)
  ball.spin.z = Math.fround(ball.spin.z)
  return ball
}

const travel = (ball: Ball, duration: number) => advanceFree(copyBall(ball), duration)

// Only reject a shot that demonstrably stops short in free travel.
export function stopsShort(launch: Ball, goalX: number) {
  const ball = copyBall(launch)
  for (let i = 0; i < 30 / DT; i++) {
    if (Math.sign(goalX) * (ball.position.x - goalX) >= 0) return false
    const { x, y, z } = ball.velocity
    if (!x && !y && !z && !ball.position.z) return true
    advanceFree(ball, DT)
  }
  return false
}

// A deliberate save preserves the offside phase. Project the incident ball without the touch.
export function goalThreat(incident: Ball, defending: Direction, pitch: Pitch, fraction: number) {
  let ball = incident
  let duration = fraction < 1 ? DT * (1 - fraction) : DT
  while (defending * ball.velocity.x < 0) {
    const next = travel(ball, duration)
    const exit = firstExit(ball.position, next.position, 0, pitch)
    const frame = frameImpact(ball, next, duration, exit?.fraction ?? Infinity, travel, pitch)
    if (frame) return defending * frame.frame.position.x < 0
    // Include near misses within one ball diameter of the opening.
    if (exit) {
      const z = ball.position.z + exit.fraction * (next.position.z - ball.position.z)
      return -defending * exit.position.x >= pitch.length / 2 &&
        Math.abs(exit.position.y) <= pitch.goalWidth / 2 + 2 * RADIUS &&
        z + RADIUS <= pitch.goalHeight + 2 * RADIUS
    }
    ball = next
    duration = DT
  }
  return false
}

function inward(spot: Point, velocity: Point, field: Pitch) {
  return (Math.abs(spot.x) < field.length / 2 || spot.x * velocity.x < 0) &&
    (Math.abs(spot.y) < field.width / 2 || spot.y * velocity.y < 0)
}

type Hit = { save?: Save, ball: Ball, constraints: Constraint[] }

// Only a previously loaded foot can support the ball across the compliance gap.
function supports(constraints: Constraint[], { position: p }: Ball, t: number, start: Boot[], end: Boot[],
  contacts: Contact[]) {
  for (let i = 0; i < start.length; i++) {
    if (constraints.some(c => c.index === i)) continue
    const dx = end[i].x - start[i].x, dy = end[i].y - start[i].y
    const x = p.x - start[i].x - t * dx, y = p.y - start[i].y - t * dy
    const d = Math.hypot(x, y)
    if (d > contactDistance + (contacts.some(c => c.index === i) ? give : 1e-9) || d < 1e-10) continue
    constraints.push({ index: i, strike: false,
      foot: { x: dx / DT, y: dy / DT, z: 0 }, normal: { x: x / d, y: y / d, z: 0 } })
  }
}

function resolve(hit: Hit, incident: Ball, players: Runner[], field: Pitch, prior?: FrameHit[]) {
  const { ball, constraints } = hit
  const fixed = supportFaces(incident.position, prior, give, field)
  if (constraints.length > 1 || fixed.length) {
    const joint = coupled(incident, constraints, fixed)
    // Credit the largest impulse last, breaking ties by player ID after solving motion.
    const impulses = joint.changes.map(c => ({ ...c, strength: magnitude(c.change) }))
      .filter(p => p.strength > 1e-6)
      .sort((a, b) => a.strength - b.strength || (players[a.index].id < players[b.index].id ? -1 : 1))
    if (impulses.length) return { ball: joint.ball, impulses }
  }
  const change = { x: ball.velocity.x - incident.velocity.x, y: ball.velocity.y - incident.velocity.y }
  return { ball, impulses: [{ ...constraints[0], change }] }
}

function roundImpact(ball: Ball) {
  // Commit each impulse once at single precision for replay across runtimes.
  for (const k of axes) {
    ball.velocity[k] = Math.fround(ball.velocity[k])
    ball.spin[k] = Math.fround(ball.spin[k])
  }
}

function prepared(boot: Boot, command: Intent, player: Runner, spent: boolean) {
  return boot.plant !== 0 && boot.swing > 0 && !spent &&
    cos(command.facing - player.facing) >= cos(.2)
}

export function releaseSwings(spent: Set<number>, end: Boot[], intents: Intent[]) {
  // Require both release and recovery. A brief loss of support can zero a swing mid-command.
  for (const i of spent) if (end[i].swing === 0 && intents[i].swing === 0) spent.delete(i)
}

// Integrate only completed flight segments, using spin just before each impulse.
function addTurn(turn: Vec, spin: Vec, dt: number) {
  turn.x += spin.x * dt
  turn.y += spin.y * dt
  turn.z += spin.z * dt
}

function touchedAt(contacts: readonly Contact[], index: number, elapsed: number) {
  for (let i = 0; i < contacts.length; i++) {
    const contact = contacts[i]
    if (contact.index === index && contact.fraction >= elapsed - 1e-10) return true
  }
  return false
}

type Stop = (touches: readonly Contact[], posts: Step['frameHits']) => boolean

export function stepBall(ball: Ball, players: Runner[], intents: Intent[], feet: Feet,
  last: Team, restart?: Restart, field: Pitch = small, home: Direction = 1,
  stopAfter?: Stop, turn?: Vec): Step {
  return integrate(ball, players, intents, feet, last, restart, field, home, stopAfter, turn)
}

const isStrike = (contact: Contact) => contact.kind === 'strike'
const stopAtStrike = (touches: readonly Contact[]) => touches.some(isStrike)

// Only the untouched part of this estimate is common to different approaches.
// Steering sees coordinates. Only a strike can return a ball, off the shared path.
export function forecastKicks(initial: Ball, repeat = false) {
  const path = repeat ? [copyBall(initial)] : undefined
  return (self: Runner, boot: Boot | undefined, options: { pitch?: Pitch, homeDirection?: Direction },
    ticks: number, stop: boolean, steer: (player: Runner, tick: number, x: number, y: number) => Intent) => {
    const players = [{ ...self }]
    const move = boot ? forecastMotor(self.id, boot) : motor()
    const spent = new Set<number>()
    let start = [boot ?? bootAt(self)]
    let state = path?.[0] ?? initial
    for (let tick = 0; tick < ticks; tick++) {
      const { x, y } = state.position
      const commands = [steer(players[0], tick, x, y)]
      for (let i = 0; i < substeps; i++) {
        const end = move(players, commands, options.pitch)
        const index = tick * substeps + i
        const step = integrate(state, players, commands, { start, end, spent }, self.team,
          undefined, options.pitch, options.homeDirection, stop ? stopAtStrike : undefined, undefined, path, index)
        const hit = commands[0].swing > 0 && step.contacts.find(isStrike)
        if (hit) return { delay: (index + hit.fraction) * DT, point: hit.position, swing: end[0].swing, launch: step.ball }
        if (step.exit || spent.size) return
        state = step.ball
        start = end
      }
    }
  }
}

// After each impulse, retest the remaining path before accepting an exit.
function integrate(ball: Ball, players: Runner[], intents: Intent[], { start, end, spent, ankles, surfaces }: Feet,
  last: Team, restart?: Restart, field: Pitch = small, home: Direction = 1,
  stopAfter?: Stop, turn?: Vec, path?: Ball[], index = 0): Step {
  releaseSwings(spent, end, intents)
  const contacts: Contact[] = []
  const result: Step = { ball, contacts }
  let elapsed = 0, impacts = 0
  while (elapsed < 1) {
    const remaining = 1 - elapsed
    // A boot, frame hit or exit always leaves the path, even at fraction zero.
    const free = restart ? ball : path && !impacts && path[index] === ball
      ? path[index + 1] ??= travel(ball, DT)
      : travel(ball, remaining * DT)
    const a = ball.position, b = free.position
    const exit = firstExit(a, b, last, field, home)
    const line = exit?.fraction ?? Infinity
    const obstacle = restart ? undefined : frameImpact(ball, free, remaining * DT, line, travel, field)
    const limit = obstacle?.frame.fraction ?? line
    let first = limit
    let hit: Hit | undefined
    for (let i = 0; i < players.length; i++) {
      const p = players[i], command = intents[i], boot = end[i]
      if (restart && (p.id !== restart.taker || command.swing <= 0)) continue
      // Allow a returning ball to hit the same boot again only after another impact.
      if (touchedAt(contacts, i, elapsed)) continue
      const dx = boot.x - start[i].x, dy = boot.y - start[i].y
      const x = a.x - start[i].x - elapsed * dx, y = a.y - start[i].y - elapsed * dy
      // A swing can start in contact but still needs positive closing speed.
      const u = x*x + y*y <= contactDistance*contactDistance ? 0
        : bootCrossing(contactDistance, x, y, b.x - a.x - remaining * dx, b.y - a.y - remaining * dy)
      if (u > 1 || u >= limit || u > first + 1e-9) continue
      const at = travel(ball, u * remaining * DT)
      if (at.position.z > bootHeight) continue
      const t = elapsed + u * remaining
      const nx = at.position.x - start[i].x - t * dx, ny = at.position.y - start[i].y - t * dy
      const distance = Math.hypot(nx, ny)
      if (!distance) continue
      const normal = { x: nx / distance, y: ny / distance, z: 0 }
      const fx = cos(p.facing), fy = sin(p.facing)
      // Include residual swing during recovery. Unplanted boots can still deflect by translation.
      const strike = prepared(boot, command, p, spent.has(i)) &&
        normal.x * fx + normal.y * fy >= cos(.6)
      if (restart && !strike) continue
      const swing = Math.min(swingLimit(limits(p), command.action), boot.swing)
      const foot = strike ? { x: swing * fx, y: swing * fy, z: 0 } : { x: dx / DT, y: dy / DT, z: 0 }
      if ((foot.x - at.velocity.x) * normal.x + (foot.y - at.velocity.y) * normal.y < 1e-6) continue
      const touched = strike ? impact(at, foot, normal) : impact(at, foot, normal, passive.rebound, passive.friction)
      if (!touched || (restart && !inward(restart.spot, at.velocity, field))) continue
      const constraint = { index: i, strike, foot, normal }
      if (!hit || u < first - 1e-9) hit = { ball: at, constraints: [constraint] }
      else hit.constraints.push(constraint)
      first = Math.min(first, u)
    }
    if (!restart && surfaces && 'boxDepth' in field) for (const surface of surfaces) {
      const { index } = surface, p = players[index]
      // Never pick up a teammate's pass or re-handle a release.
      if (last === p.team || contacts.some(c => c.index === index)) continue
      const save = block(surface, p, field as MarkedPitch, ball, free, elapsed, first, travel)
      if (!save) continue
      first = save.u
      hit = { ball: save.ball, save: save.save,
        constraints: [{ index, strike: false, foot: save.foot, normal: save.normal }] }
    }
    if (!hit && obstacle) {
      if (turn) addTurn(turn, obstacle.incomingSpin, remaining * obstacle.frame.fraction * DT)
      ball = obstacle.ball
      roundImpact(ball)
      elapsed += remaining * obstacle.frame.fraction
      if (obstacle.frame.resting) break
      const hits = result.frameHits ??= []
      // Test separation on the recoiling boot path at the instant of the rebound.
      const touching: number[] = []
      for (const [index, foot] of start.entries()) {
        if (!separated(between(foot, end[index], elapsed), ball.position)) touching.push(index)
      }
      hits.push({ ...obstacle.frame, fraction: elapsed, touching })
      if (++impacts > 24) throw new Error('Frame contact did not converge within the physics step')
      continue
    }
    if (!hit) {
      if (!exit) {
        if (turn) addTurn(turn, free.spin, remaining * DT)
        result.ball = free
        return result
      }
      // Stop at the whistle on the crossing chord, discarding the predicted free endpoint.
      const at = travel(ball, remaining * exit.fraction * DT)
      if (turn) addTurn(turn, at.spin, remaining * exit.fraction * DT)
      Object.assign(at.position, exit.position)
      exit.fraction = elapsed + remaining * exit.fraction
      result.ball = at
      result.exit = exit
      return result
    }
    if (++impacts > 24) throw new Error('Boot contact did not converge within the physics step')
    const incident = travel(ball, first * remaining * DT)
    if (turn) addTurn(turn, incident.spin, first * remaining * DT)
    elapsed += remaining * first
    if (!restart && !hit.save) supports(hit.constraints, incident, elapsed, start, end, contacts)
    const resolved = resolve(hit, incident, players, field, result.frameHits)
    ball = resolved.ball
    roundImpact(ball)
    // Only endpoint displacement persists beyond this step. Keep rebound paths private.
    start = start.slice()
    end = end.slice()
    const firstContact = contacts.length
    for (const { index, strike, normal, foot, change } of resolved.impulses) {
      if (!hit.save) recoil(start, end, ankles?.get(index), elapsed, index, change, normal, strike ? foot : undefined)
      const loaded = prepared(end[index], intents[index], players[index], spent.has(index))
      if (strike) spent.add(index)
      last = players[index].team
      restart = undefined
      const { x, y } = ball.position
      contacts.push({ index, incident, save: hit.save, prepared: !hit.save && loaded, fraction: elapsed, kind: strike ? 'strike' : 'touch',
        position: { x, y }, speed: Math.fround(magnitude(ball.velocity)) })
    }
    // Let the referee stop play between impacts, never between simultaneous impulses.
    if (stopAfter?.(contacts.slice(firstContact), result.frameHits)) break
    if (hit.save === 'catch') {
      result.caught = hit.constraints[0].index
      break
    }
  }
  result.ball = ball
  return result
}
