import { sin, cos } from '../angles.ts'
import { advance } from '../../physics/motion.ts'
import { magnitude } from '../../physics/shot.ts'
import { impact } from '../../physics/strike.ts'
import { DT, type Ball, type Environment } from '../../physics/types.ts'
import { contactDistance, field, type Boot, type Intent, type Point, type Restart, type Runner, type Team } from '../model.ts'
import { firstExit, type Exit } from './boundary.ts'

const turf: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }
type Contact = {
  index: number
  fraction: number
  kind: 'touch' | 'strike'
  position: Point
  speed: number
}
type Step = { ball: Ball, contacts: Contact[], exit?: Exit }
type Feet = { start: Boot[], end: Boot[], spent: Set<number> }

function travel(ball: Ball, duration: number) {
  const next = { position: { ...ball.position }, velocity: { ...ball.velocity }, spin: { ...ball.spin } }
  advance(next, turf, duration)
  // Turf spin decay uses the runtime exponential.
  next.spin.z = Math.fround(next.spin.z)
  return next
}

// Relative disc sweep as in the possession drill. A boot already in range can
// start a swing from rest. The impulse still requires positive closing speed.
function approach(x: number, y: number, dx: number, dy: number) {
  const c = x*x + y*y - contactDistance*contactDistance
  if (c <= 0) return 0
  const b = x*dx + y*dy
  if (b >= 0) return Infinity
  const disc = b*b - (dx*dx + dy*dy)*c
  return disc < 0 ? Infinity : c / (Math.sqrt(disc) - b)
}

function inward(spot: Point, velocity: Point) {
  return (Math.abs(spot.x) < field.length / 2 || spot.x * velocity.x < 0) &&
    (Math.abs(spot.y) < field.width / 2 || spot.y * velocity.y < 0)
}

// A sweep ends at the first real impulse or line crossing. After an impulse,
// retest the remaining path, including other boots, before accepting any exit.
export function stepBall(ball: Ball, players: Runner[], intents: Intent[], { start, end, spent }: Feet,
  last: Team, restart?: Restart): Step {
  // One powered impact per continuous motor swing. A pinned ball can rebound
  // onto the same foot, but that boot must recover before it can strike again.
  for (const i of spent) if (end[i].swing === 0) spent.delete(i)
  const contacts: Contact[] = []
  let elapsed = 0
  while (elapsed < 1) {
    const remaining = 1 - elapsed
    const free = restart ? ball : travel(ball, remaining * DT)
    const a = ball.position, b = free.position
    const exit = firstExit(a, b, last)
    let first = exit?.fraction ?? Infinity
    let hit: { ball: Ball, index: number, strike: boolean } | undefined
    for (let i = 0; i < players.length; i++) {
      const p = players[i], command = intents[i], boot = end[i]
      if (restart && (p.id !== restart.taker || command.swing <= 0)) continue
      // One impulse per boot per substep bounds even a ball pinched between feet.
      if (contacts.some(c => c.index === i)) continue
      const dx = boot.x - start[i].x, dy = boot.y - start[i].y
      const x = a.x - start[i].x - elapsed * dx, y = a.y - start[i].y - elapsed * dy
      const u = approach(x, y, b.x - a.x - remaining * dx, b.y - a.y - remaining * dy)
      if (u > 1 || u >= first) continue
      const at = travel(ball, u * remaining * DT)
      if (at.position.z > .12) continue
      const t = elapsed + u * remaining
      const nx = at.position.x - start[i].x - t * dx, ny = at.position.y - start[i].y - t * dy
      const distance = Math.hypot(nx, ny)
      if (!distance) continue
      const normal = { x: nx / distance, y: ny / distance, z: 0 }
      const fx = cos(p.facing), fy = sin(p.facing)
      // Use the achieved swing, including its wind-down. A glancing or unplanted
      // boot can still deflect a live ball at its actual translation speed.
      const strike = boot.plant !== 0 && boot.swing > 0 && !spent.has(i) &&
        cos(command.facing - p.facing) >= cos(.2) &&
        normal.x * fx + normal.y * fy >= cos(.6)
      if (restart && !strike) continue
      const swing = Math.min(12, boot.swing)
      const touched = strike
        ? impact(at, { x: swing * fx, y: swing * fy, z: 0 }, normal)
        : impact(at, { x: dx / DT, y: dy / DT, z: 0 }, normal, .31, .08)
      if (!touched || (restart && !inward(restart.spot, at.velocity))) continue
      // Three-component slip norms can differ in their last bit between
      // runtimes. Commit the impulse once at single precision.
      for (const v of [at.velocity, at.spin]) {
        v.x = Math.fround(v.x)
        v.y = Math.fround(v.y)
        v.z = Math.fround(v.z)
      }
      first = u
      hit = { ball: at, index: i, strike }
    }
    if (!hit) {
      if (!exit) return { ball: free, contacts }
      // The free endpoint was a prediction. End the step at the whistle,
      // on the same chord that decided whether the boot arrived in time.
      const at = travel(ball, remaining * exit.fraction * DT)
      Object.assign(at.position, exit.position)
      exit.fraction = elapsed + remaining * exit.fraction
      return { ball: at, contacts, exit }
    }
    elapsed += remaining * first
    ball = hit.ball
    if (hit.strike) spent.add(hit.index)
    last = players[hit.index].team
    restart = undefined
    const { x, y } = ball.position
    contacts.push({ index: hit.index, fraction: elapsed, kind: hit.strike ? 'strike' : 'touch',
      position: { x, y }, speed: Math.fround(magnitude(ball.velocity)) })
  }
  return { ball, contacts }
}
