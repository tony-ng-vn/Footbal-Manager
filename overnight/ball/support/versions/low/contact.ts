import { sin, cos } from '../angles.ts'
import { advance } from '../turf.ts'
import { magnitude } from '../../physics/shot.ts'
import { impact } from '../../physics/strike.ts'
import { DT, RADIUS, type Ball, type Environment } from '../../physics/types.ts'
import { bootRadius, contactDistance, field as small, type Pitch, type Direction, type Boot, type Intent, type Point, type Restart, type Runner, type Team } from '../model.ts'
import { bootHeight, give, recoil, separated, type Ankles } from '../ankle.ts'
import { coupled, passive, type Constraint } from './compression.ts'
import { frameImpact, supportFaces, type FrameHit } from './frame.ts'
import { firstExit, type Exit } from './boundary.ts'

const turf: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }
type Contact = {
  // Pre-impact state shared by simultaneous impulses. Never use the
  // velocity at the start of the step to judge a later collision.
  incident: Ball
  prepared: boolean
  index: number
  fraction: number
  kind: 'touch' | 'strike'
  position: Point
  speed: number
}
type Step = { ball: Ball, contacts: Contact[], exit?: Exit, stoppedAt?: number, frameHits?: (FrameHit & { touching: number[] })[] }
type Feet = { start: Boot[], end: Boot[], spent: Set<number>, ankles?: Ankles }

function travel(ball: Ball, duration: number) {
  const next = { position: { ...ball.position }, velocity: { ...ball.velocity }, spin: { ...ball.spin } }
  advance(next, turf, duration)
  // Keep vertical spin at the same precision between contact substeps.
  next.spin.z = Math.fround(next.spin.z)
  return next
}

// A referee only needs this counterfactual when a deliberate play might
// clear an existing offside position. Follow the incident ball alone with
// the same turf, frame and whole-ball crossing as the live path.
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

// Relative disc sweep. It gives the exact first contact for a stationary
// ball and a cheap rejection test for a path bent by flight or turf.
function approach(x: number, y: number, dx: number, dy: number, radius: number) {
  const c = x*x + y*y - radius*radius
  if (c <= 0) return 0
  const b = x*dx + y*dy
  if (b >= 0) return Infinity
  const disc = b*b - (dx*dx + dy*dy)*c
  return disc < 0 ? Infinity : c / (Math.sqrt(disc) - b)
}

// Keep the inside end of the bracket, finer than the simultaneous contact
// tolerance. Sample from the original state so the trial steps add no drag.
function crossing(lo: number, inside: (u: number) => boolean) {
  let hi = 1
  for (let i = 0; i < 34; i++) {
    const mid = (lo + hi) / 2
    if (inside(mid)) hi = mid
    else lo = mid
  }
  return hi
}

// The top can support the centre only over the boot itself. An overhanging
// glancing ball still needs a closing side contact in the effective disc.
function bootNormal(x: number, y: number, z: number, tolerance: number) {
  const distance = Math.hypot(x, y)
  if (z > bootHeight || distance > contactDistance + tolerance) return
  if (distance <= bootRadius && z + RADIUS > bootHeight) return { x: 0, y: 0, z: 1 }
  if (distance) return { x: x / distance, y: y / distance, z: 0 }
}

// If a small rebound returns to the supporting face in the same interval,
// settle it without a second kick. A moving foot cannot carry the ball.
function settleOnTop(ball: Ball, free: Ball, start: Boot[], end: Boot[], elapsed: number) {
  const a = ball.position, b = free.position
  if (Math.abs(a.z - bootHeight) > 1e-9 || ball.velocity.z < 0 || b.z >= bootHeight) return
  for (let i = 0; i < start.length; i++) {
    const x = start[i].x + elapsed * (end[i].x - start[i].x)
    const y = start[i].y + elapsed * (end[i].y - start[i].y)
    if (Math.hypot(a.x - x, a.y - y) > bootRadius ||
      Math.hypot(b.x - end[i].x, b.y - end[i].y) > bootRadius) continue
    b.z = bootHeight
    free.velocity.z = 0
    return
  }
}

function meeting(ball: Ball, free: Ball, boot: Boot, dx: number, dy: number, elapsed: number, bend: number) {
  const remaining = 1 - elapsed
  const a = ball.position, b = free.position
  const x = a.x - boot.x - elapsed * dx, y = a.y - boot.y - elapsed * dy
  // Only cull distant feet with the padded chord. A real touch always
  // needs the unpadded disc and the actual height at the same instant.
  let u = approach(x, y, b.x - a.x - remaining * dx, b.y - a.y - remaining * dy, contactDistance + bend)
  if (u > 1) return
  const r2 = contactDistance * contactDistance
  if (bend && x*x + y*y > r2) {
    // If both ends are clear, bracket up to closest approach. A short
    // overlap can occur entirely between two clear endpoints.
    const passes = (b.x - boot.x - dx)**2 + (b.y - boot.y - dy)**2 > r2
    u = crossing(0, mid => {
      const { position: p, velocity: v } = travel(ball, mid * remaining * DT)
      const t = elapsed + mid * remaining
      const rx = p.x - boot.x - t * dx, ry = p.y - boot.y - t * dy
      return rx*rx + ry*ry <= r2 || (passes && rx*(v.x - dx/DT) + ry*(v.y - dy/DT) >= 0)
    })
  }
  let at = travel(ball, u * remaining * DT)
  if (at.position.z > bootHeight) {
    if (b.z > bootHeight) return
    // A glancing ball can enter the disc before descending to boot height.
    u = crossing(u, mid => travel(ball, mid * remaining * DT).position.z <= bootHeight)
    at = travel(ball, u * remaining * DT)
  }
  const t = elapsed + u * remaining
  const nx = at.position.x - boot.x - t * dx, ny = at.position.y - boot.y - t * dy
  const normal = bootNormal(nx, ny, at.position.z, 1e-12)
  if (normal) return { u, at, normal }
}

function inward(spot: Point, velocity: Point, field: Pitch) {
  return (Math.abs(spot.x) < field.length / 2 || spot.x * velocity.x < 0) &&
    (Math.abs(spot.y) < field.width / 2 || spot.y * velocity.y < 0)
}

type Hit = { ball: Ball, constraints: Constraint[] }

// A foot resting against the ball need not be closing until another impulse
// drives the ball into it. Keep the small compliance band only for a foot
// already loaded in this interval, never for a new kick.
function supports(constraints: Constraint[], { position: p }: Ball, t: number, start: Boot[], end: Boot[],
  contacts: Contact[]) {
  for (let i = 0; i < start.length; i++) {
    if (constraints.some(c => c.index === i)) continue
    const dx = end[i].x - start[i].x, dy = end[i].y - start[i].y
    const x = p.x - start[i].x - t * dx, y = p.y - start[i].y - t * dy
    const normal = bootNormal(x, y, p.z, contacts.some(c => c.index === i) ? give : 1e-9)
    if (normal) constraints.push({ index: i, strike: false, foot: { x: dx / DT, y: dy / DT, z: 0 }, normal })
  }
}

function resolve(hit: Hit, incident: Ball, players: Runner[], field: Pitch, prior?: FrameHit[]) {
  const { ball, constraints } = hit
  const fixed = supportFaces(incident.position, prior, give, field)
  if (constraints.length > 1 || fixed.length) {
    const joint = coupled(incident, constraints, fixed)
    // Credit the largest impulse last for boundary decisions. Equal impulses
    // use stable player IDs. Event order has no effect on the solved motion.
    const impulses = joint.changes.map(c => ({ ...c, strength: Math.hypot(c.change.x, c.change.y, c.change.z) }))
      .filter(p => p.strength > 1e-6)
      .sort((a, b) => a.strength - b.strength || (players[a.index].id < players[b.index].id ? -1 : 1))
    if (impulses.length) return { ball: joint.ball, impulses }
  }
  const change = { x: ball.velocity.x - incident.velocity.x, y: ball.velocity.y - incident.velocity.y }
  return { ball, impulses: [{ ...constraints[0], change }] }
}

function roundImpact(ball: Ball) {
  // Commit each impulse once at single precision for replay across runtimes.
  for (const v of [ball.velocity, ball.spin]) {
    v.x = Math.fround(v.x)
    v.y = Math.fround(v.y)
    v.z = Math.fround(v.z)
  }
}

function prepared(boot: Boot, command: Intent, player: Runner, spent: boolean) {
  return boot.plant !== 0 && boot.swing > 0 && !spent &&
    cos(command.facing - player.facing) >= cos(.2)
}

// A sweep ends at the first real impulse or line crossing. After an impulse,
// retest the remaining path, including other boots, before accepting any exit.
export function stepBall(ball: Ball, players: Runner[], intents: Intent[], { start, end, spent, ankles }: Feet,
  last: Team, restart?: Restart, field: Pitch = small, home: Direction = 1,
  stopAfter?: (touches: readonly Contact[], posts: Step['frameHits']) => boolean): Step {
  // One powered impact per continuous motor swing. A pinned ball can rebound
  // onto the same foot, but that boot must recover before it can strike again.
  // Brief loss of alignment or support can put swing speed through zero
  // while the same command is still winding up. Require a released request.
  for (const i of spent) if (end[i].swing === 0 && intents[i].swing === 0) spent.delete(i)
  const contacts: Contact[] = []
  const result: Step = { ball, contacts }
  let elapsed = 0, impacts = 0
  while (elapsed < 1) {
    const remaining = 1 - elapsed
    const free = restart ? ball : travel(ball, remaining * DT)
    if (!restart) settleOnTop(ball, free, start, end, elapsed)
    const a = ball.position, b = free.position
    const exit = firstExit(a, b, last, field, home)
    const line = exit?.fraction ?? Infinity
    const obstacle = restart ? undefined : frameImpact(ball, free, remaining * DT, line, travel, field)
    const limit = obstacle?.frame.fraction ?? line
    const bend = remaining * DT * (Math.abs(free.velocity.x - ball.velocity.x) +
      Math.abs(free.velocity.y - ball.velocity.y))
    let first = limit
    let hit: Hit | undefined
    for (let i = 0; i < players.length; i++) {
      const p = players[i], command = intents[i], boot = end[i]
      if (restart && (p.id !== restart.taker || command.swing <= 0)) continue
      // Retest a returning ball after another contact. Never apply the
      // same impulse twice at a single instant.
      if (contacts.some(c => c.index === i && c.fraction >= elapsed - 1e-10)) continue
      const dx = boot.x - start[i].x, dy = boot.y - start[i].y
      const contact = meeting(ball, free, start[i], dx, dy, elapsed, bend)
      if (!contact || contact.u >= limit || contact.u > first + 1e-9) continue
      const { u, at, normal } = contact
      // Check the shortened path too. Deceleration can put the ball over
      // the line or into the post ahead of the full chord's prediction.
      if (exit && firstExit(a, at.position, last, field, home)) continue
      if (obstacle && frameImpact(ball, at, u * remaining * DT, Infinity, travel, field)) continue
      const fx = cos(p.facing), fy = sin(p.facing)
      // Compare the two available normal speeds. A slow wind-up cannot
      // take away a live touch or spend the swing on it. A prepared kick
      // wins a tie within numerical error. Only a kick may release a restart.
      const travelSpeed = (dx * normal.x + dy * normal.y) / DT
      const swing = Math.min(12, boot.swing)
      const face = normal.x * fx + normal.y * fy
      const strike = prepared(boot, command, p, spent.has(i)) && face >= cos(.6) &&
        (restart !== undefined || swing * face >= travelSpeed - 1e-9)
      if (restart && !strike) continue
      const foot = strike ? { x: swing * fx, y: swing * fy, z: 0 } : { x: dx / DT, y: dy / DT, z: 0 }
      const closing = (foot.x - at.velocity.x) * normal.x + (foot.y - at.velocity.y) * normal.y - at.velocity.z * normal.z
      if (closing < 1e-6) continue
      const touched = strike ? impact(at, foot, normal) : impact(at, foot, normal, closing * DT < give ? 0 : passive.rebound, passive.friction)
      if (!touched || (restart && !inward(restart.spot, at.velocity, field))) continue
      const constraint = { index: i, strike, foot, normal }
      if (!hit || u < first - 1e-9) hit = { ball: at, constraints: [constraint] }
      else hit.constraints.push(constraint)
      first = Math.min(first, u)
    }
    if (!hit && obstacle) {
      // A rebound is a physical impact, never a new player touch. Rerun
      // the race on the remaining time, including a possible second face.
      ball = obstacle.ball
      roundImpact(ball)
      elapsed += remaining * obstacle.frame.fraction
      if (obstacle.frame.resting) break
      const hits = result.frameHits ??= []
      // A return off the post can meet the same boot before the end of
      // this step. Sample the actual chord after recoil at the rebound.
      const touching: number[] = []
      for (const [index, foot] of start.entries()) {
        const x = foot.x + elapsed * (end[index].x - foot.x)
        const y = foot.y + elapsed * (end[index].y - foot.y)
        if (!separated({ x, y }, ball.position)) touching.push(index)
      }
      hits.push({ ...obstacle.frame, fraction: elapsed, touching })
      if (++impacts > 24) throw new Error('Frame contact did not converge within the physics step')
      continue
    }
    if (!hit) {
      result.ball = free
      if (!exit) return result
      // The free endpoint was a prediction. End the step at the whistle,
      // on the same chord that decided whether the boot arrived in time.
      const at = travel(ball, remaining * exit.fraction * DT)
      Object.assign(at.position, exit.position)
      exit.fraction = elapsed + remaining * exit.fraction
      result.ball = at
      result.exit = exit
      return result
    }
    if (++impacts > 24) throw new Error('Boot contact did not converge within the physics step')
    const incident = travel(ball, first * remaining * DT)
    elapsed += remaining * first
    if (!restart) supports(hit.constraints, incident, elapsed, start, end, contacts)
    const resolved = resolve(hit, incident, players, field, result.frameHits)
    ball = resolved.ball
    roundImpact(ball)
    // Use private trajectories for substep rebounds. Only the displacement
    // needed to clear the ball at the endpoint persists into the next step.
    start = start.slice()
    end = end.slice()
    const firstContact = contacts.length
    for (const { index, strike, normal, foot, change } of resolved.impulses) {
      recoil(start, end, ankles?.get(index), elapsed, index, change, normal, strike ? foot : undefined)
      const loaded = prepared(end[index], intents[index], players[index], spent.has(index))
      if (strike) spent.add(index)
      last = players[index].team
      restart = undefined
      const { x, y } = ball.position
      contacts.push({ index, incident, prepared: loaded, fraction: elapsed, kind: strike ? 'strike' : 'touch',
        position: { x, y }, speed: Math.fround(magnitude(ball.velocity)) })
    }
    // Coupled impulses form one physical instant. The referee may end
    // play here, before another sweep can move the ball or load a boot.
    if (stopAfter?.(contacts.slice(firstContact), result.frameHits)) {
      result.stoppedAt = elapsed
      break
    }
  }
  result.ball = ball
  return result
}
