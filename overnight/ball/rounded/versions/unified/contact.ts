import { sin, cos } from '../angles.ts'
import { advance } from '../turf.ts'
import { magnitude } from '../../physics/shot.ts'
import { impact } from '../../physics/strike.ts'
import { DT, RADIUS, type Ball, type Environment } from '../../physics/types.ts'
import { bootRadius, contactDistance, field as small, type Pitch, type Direction, type Boot, type Intent, type Point, type Restart, type Runner, type Team } from '../model.ts'
import { bootHeight, bootSurface, give, recoil, separated, type Ankles } from '../ankle.ts'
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

// Keep the first fraction on the new side of the crossing. The bracket
// is finer than the simultaneous contact tolerance. Always sample from
// the same incident state, so trial advances cannot accumulate drag.
function crossing(lo: number, crossed: (u: number) => boolean) {
  let hi = 1
  for (let i = 0; i < 34; i++) {
    const mid = (lo + hi) / 2
    if (crossed(mid)) hi = mid
    else lo = mid
  }
  return hi
}

// A resting ball or a small returning bounce can be supported only
// until the footprint leaves. Query the same path at intervening hits.
function supportedPath(ball: Ball, start: Boot[], end: Boot[], elapsed: number) {
  const p = ball.position
  if (Math.abs(p.z - bootHeight) > 1e-9 || ball.velocity.z < 0) return travel
  const duration = (1 - elapsed) * DT
  const free = travel(ball, duration)
  if (free.position.z >= bootHeight) return travel
  // Follow contiguous top support. At a handover, test the next sole
  // at the release instant. Any open interval restores free flight.
  let reach = 0
  for (let k = 0; k < start.length && reach < 1; k++) {
    const from = reach
    const at = from ? travel(ball, from * duration).position : p
    const t = elapsed + from * (1 - elapsed)
    for (let i = 0; i < start.length; i++) {
      const dx = end[i].x - start[i].x, dy = end[i].y - start[i].y
      if (Math.hypot(at.x - start[i].x - t * dx, at.y - start[i].y - t * dy) > bootRadius) continue
      if (Math.hypot(free.position.x - end[i].x, free.position.y - end[i].y) <= bootRadius) {
        reach = 1
        break
      }
      const leave = crossing(from, u => {
        const b = travel(ball, u * duration).position
        const time = elapsed + u * (1 - elapsed)
        return Math.hypot(b.x - start[i].x - time * dx, b.y - start[i].y - time * dy) > bootRadius
      })
      reach = Math.max(reach, leave)
    }
    if (reach === from) break
  }
  const covered = reach * duration
  if (!covered) return travel
  return (initial: Ball, seconds: number) => {
    const t = Math.min(covered, seconds)
    const next = travel(initial, t)
    if (!t || next.position.z >= bootHeight || next.velocity.z >= 0)
      return t === seconds ? next : travel(initial, seconds)
    // Only cancel downward motion into a face already under the ball.
    next.position.z = bootHeight
    next.velocity.z = 0
    return t === seconds ? next : travel(next, seconds - t)
  }
}

// Use the actual partial advances, not an interpolation of the final
// velocity. A graze can enter and leave between two clear endpoints.
function entry(ball: Ball, free: Ball, start: Boot, end: Boot, elapsed: number, path: typeof travel) {
  const dx = end.x - start.x, dy = end.y - start.y
  const duration = (1 - elapsed) * DT
  function sample(u: number) {
    const { position: p, velocity: v } = u ? path(ball, u * duration) : ball
    const t = elapsed + u * (1 - elapsed)
    const { gap, normal: n } = bootSurface(p.x - start.x - t * dx, p.y - start.y - t * dy, p.z)
    const speed = (v.x - dx / DT) * n.x + (v.y - dy / DT) * n.y + v.z * n.z
    return { gap, speed }
  }
  const b = free.position
  const passes = bootSurface(b.x - end.x, b.y - end.y, b.z).gap > 0
  const initial = sample(0)
  let lo = 0
  if (initial.gap <= 0) {
    if (initial.speed <= 0) return 0
    // An opening overlap is not a new impact. A short arc can clear
    // the rim and fall back in this same interval.
    if (passes) return Infinity
    lo = crossing(0, u => sample(u).speed <= 0)
    if (sample(lo).gap <= 0) return Infinity
  }
  return crossing(lo, u => {
    const { gap, speed } = sample(u)
    return gap <= 0 || (passes && speed >= 0)
  })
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
    const { gap, normal } = bootSurface(x, y, p.z)
    if (gap > (contacts.some(c => c.index === i) ? give : 1e-9)) continue
    constraints.push({ index: i, strike: false, foot: { x: dx / DT, y: dy / DT, z: 0 }, normal })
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
    const path = restart ? travel : supportedPath(ball, start, end, elapsed)
    const free = restart ? ball : path(ball, remaining * DT)
    const a = ball.position, b = free.position
    const exit = firstExit(a, b, last, field, home)
    const line = exit?.fraction ?? Infinity
    const obstacle = restart ? undefined : frameImpact(ball, free, remaining * DT, line, path, field)
    const limit = obstacle?.frame.fraction ?? line
    // Reject distant feet with a disc enlarged by the change in
    // horizontal speed. Refine only near a curved or decelerating path.
    const raised = a.z > 0 || ball.velocity.z !== 0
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
      const x = a.x - start[i].x - elapsed * dx, y = a.y - start[i].y - elapsed * dy
      let u = approach(x, y, b.x - a.x - remaining * dx, b.y - a.y - remaining * dy, contactDistance + bend)
      if (u > 1 || u >= limit || u > first + 1e-9) continue
      if (raised || bend) u = entry(ball, free, start[i], boot, elapsed, path)
      if (u >= limit || u > first + 1e-9) continue
      const at = path(ball, u * remaining * DT)
      const t = elapsed + u * remaining
      const nx = at.position.x - start[i].x - t * dx, ny = at.position.y - start[i].y - t * dy
      const { gap, normal } = bootSurface(nx, ny, at.position.z)
      const swept = (dx / DT - at.velocity.x) * normal.x + (dy / DT - at.velocity.y) * normal.y - at.velocity.z * normal.z
      // A kick from rest is eligible on the turf. A separating boot
      // cannot kick through an overlap, even with a prepared swing.
      if (gap > 1e-12 || swept < 0 || (raised && swept < 1e-6)) continue
      if (raised || bend) {
        if (exit && firstExit(a, at.position, last, field, home)) continue
        if (obstacle && frameImpact(ball, at, u * remaining * DT, Infinity, path, field)) continue
      }
      const fx = cos(p.facing), fy = sin(p.facing)
      // A closing swing can strike. If that motion cannot reach the
      // ball, the moving boot can still make an ordinary passive touch.
      const swing = Math.min(12, boot.swing)
      const powered = (swing * fx - at.velocity.x) * normal.x + (swing * fy - at.velocity.y) * normal.y -
        at.velocity.z * normal.z
      const strike = prepared(boot, command, p, spent.has(i)) &&
        normal.x * fx + normal.y * fy >= cos(.6) && powered >= 1e-6
      if (restart && !strike) continue
      if (!strike && swept < 1e-6) continue
      const foot = strike ? { x: swing * fx, y: swing * fy, z: 0 } : { x: dx / DT, y: dy / DT, z: 0 }
      const touched = strike ? impact(at, foot, normal) : impact(at, foot, normal, passive.rebound, passive.friction)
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
      const at = path(ball, remaining * exit.fraction * DT)
      Object.assign(at.position, exit.position)
      exit.fraction = elapsed + remaining * exit.fraction
      result.ball = at
      result.exit = exit
      return result
    }
    if (++impacts > 24) throw new Error('Boot contact did not converge within the physics step')
    const incident = path(ball, first * remaining * DT)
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
