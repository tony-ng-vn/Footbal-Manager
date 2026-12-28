import { nearbyPost } from './rules/frame.ts'
import { sin, cos, wrap } from './angles.ts'
import { DT } from '../physics/types.ts'
import { OFFSET, accelerate, flightThreshold, swingLimit, length2D, limit, approachTime, bodyRadius, limits, type Boot, type Intent, type Motor, type Pitch, type Runner } from './model.ts'

const DIAMETER = 2 * bodyRadius
const MAX_PASSES = 80
const byId = (a: Runner, b: Runner) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0
type Gait = Pick<Boot, 'phase' | 'plant' | 'swing'> & { preparationSteps: number }
type Step = { gait: Gait, facingX: number, facingY: number }

export type Legs = Map<string, Gait>

function capSpeed(p: Runner) {
  const max = limits(p).speed
  const squared = p.vx * p.vx + p.vy * p.vy
  if (squared <= max * max) return false
  const scale = max / Math.sqrt(squared)
  p.vx *= scale
  p.vy *= scale
  return scale < 1 - 1e-10
}

function steer(p: Runner, intent: Intent, step: Step) {
  const body = limits(p)
  const turn = intent.facing - p.facing
  // wrap returns +0 for either zero. Keep the addition even when facing is -0.
  p.facing += turn === 0 ? 0 : limit(wrap(turn), body.turn * DT)
  step.facingX = cos(p.facing)
  step.facingY = sin(p.facing)
  if (step.gait.plant) {
    const dx = intent.target.x - p.x, dy = intent.target.y - p.y
    const d = length2D(dx, dy)
    const forward = (dx * step.facingX + dy * step.facingY) / (d || 1)
    // Leave braking room for the airborne part of a stride.
    const pace = body.speed * (.5 + .5 * Math.max(0, forward))
    const rate = d ? Math.min(pace / d, Math.sqrt(2 * .8 * body.acceleration / d), 1 / approachTime) : 0
    accelerate(p, dx * rate, dy * rate)
  }
  capSpeed(p)
}

// Constrain velocities before integration so resolving overlap cannot teleport a boot.
function collide(players: Runner[], fastest: number, pitch?: Pitch) {
  const pairs: { a: Runner, b?: Runner, nx: number, ny: number, closing: number }[] = []
  let budget = MAX_PASSES
  const reach = DIAMETER + 2 * fastest * DT
  for (let i = 0; i < players.length; i++) {
    const post = nearbyPost(players[i], reach / 2, pitch)
    if (post) {
      // Pressure chains pinned to a post converge more slowly.
      budget = 2 * MAX_PASSES
      pairs.push({ a: players[i], nx: -post.normal.x, ny: -post.normal.y,
        closing: Math.max(-2, (post.distance - DIAMETER / 2) / DT) })
    }
    for (let j = 0; j < i; j++) {
      let a = players[j], b = players[i]
      if (Math.abs(b.x - a.x) >= reach || Math.abs(b.y - a.y) >= reach) continue
      if (a.id > b.id) [a, b] = [b, a]
      const dx = b.x - a.x, dy = b.y - a.y
      const d = Math.hypot(dx, dy)
      if (d >= reach) continue
      // Even coincident starts must separate over time, within the speed cap.
      pairs.push({ a, b, nx: d ? dx / d : 1, ny: d ? dy / d : 0,
        closing: Math.max(-2, (d - DIAMETER) / DT) })
    }
  }
  // Resolve chains in stable order because a third player can close a gap again.
  if (!pairs.length) return
  if (pairs.length > 1) pairs.sort((p, q) => byId(p.b ?? p.a, q.b ?? q.a) || byId(p.a, q.a))
  let capping = false
  for (let pass = 0; pass < 2 * budget; pass++) {
    let changed = false
    for (const { a, b, nx, ny, closing } of pairs) {
      const excess = (a.vx - (b?.vx ?? 0)) * nx + (a.vy - (b?.vy ?? 0)) * ny - closing
      if (excess <= 1e-8) continue
      // Against a fixed post the runner absorbs the entire impulse.
      const delta = b ? .5 * excess : excess
      a.vx -= delta * nx
      a.vy -= delta * ny
      if (b) {
        b.vx += delta * nx
        b.vy += delta * ny
      }
      changed = true
    }
    // Let opposing impulses cancel before capping speed, then recheck closing velocities.
    if (!changed || pass >= budget) capping = true
    if (!capping) continue
    for (const p of players) if (capSpeed(p)) changed = true
    if (!changed) break
  }
}

function advance(p: Runner, intent: Intent, { gait, facingX, facingY }: Step, ownGait: boolean): Boot {
  p.x += p.vx * DT
  p.y += p.vy * DT
  const speed = length2D(p.vx, p.vy)
  p.speed = speed
  // Each half cycle is a step. Only running includes a flight phase.
  const stepLength = .45 + .21 * speed
  gait.phase = (gait.phase + Math.PI * speed * DT / stepLength) % (2 * Math.PI)
  const support = cos(gait.phase)
  const body = limits(p)
  const flight = body.tapered ? flightThreshold(speed)
    : body.speed > 2 ? .3 * Math.max(0, speed - 2) / (body.speed - 2) : 0
  gait.plant = Math.abs(support) < flight ? 0 : support > 0 ? -1 : 1

  const preparing = intent.swing > 0 && gait.plant && Math.abs(wrap(intent.facing - p.facing)) <= .2
  gait.preparationSteps = preparing ? gait.preparationSteps + 1 : 0
  const target = gait.preparationSteps > Math.round(body.prepare / DT) ? Math.min(swingLimit(body, intent.action), intent.swing) : 0
  gait.swing += limit(target - gait.swing, body.swingAcceleration * DT)
  return placeBoot(p, gait, facingX, facingY, ownGait)
}

export function bootAt(p: Runner, gait: Omit<Boot, 'x' | 'y'> = { swing: 0, phase: 0, plant: -1 }): Boot {
  return placeBoot(p, gait, cos(p.facing), sin(p.facing))
}

function placeBoot(p: Runner, gait: Omit<Boot, 'x' | 'y'>, facingX: number, facingY: number, ownGait = false): Boot {
  const x = p.x + OFFSET * facingX, y = p.y + OFFSET * facingY
  // Only the motor's private gaits have a fixed set and order of fields.
  if (!ownGait) return { x, y, ...gait }
  return { x, y, phase: gait.phase, plant: gait.plant, preparationSteps: gait.preparationSteps, swing: gait.swing }
}

export function motor(supplied?: Legs): ReturnType<Motor> {
  return makeMotor(supplied ?? new Map(), !supplied)
}

export function forecastMotor(id: string, boot: Boot): ReturnType<Motor> {
  // Copy only the observed gait into the motor's private field order.
  const { phase, plant, swing, preparationSteps } = boot
  const legs: Legs = new Map()
  legs.set(id, { phase, plant, preparationSteps: preparationSteps ?? 0, swing })
  return makeMotor(legs, true)
}

function makeMotor(legs: Legs, ownGait: boolean): ReturnType<Motor> {
  // Collisions change velocity but not facing. Refill each slot from the current roster before every pass.
  const steps: Step[] = []
  return (players, intents, pitch) => {
    // Bound the collision search even when a fast player is pushed by another.
    let fastest = 0
    for (let i = 0; i < players.length; i++) {
      const p = players[i]
      fastest = Math.max(fastest, limits(p).speed)
      let gait = legs.get(p.id)
      if (!gait) {
        gait = { phase: 0, plant: -1, preparationSteps: 0, swing: 0 }
        legs.set(p.id, gait)
      }
      const step = steps[i] ??= { gait, facingX: 0, facingY: 0 }
      step.gait = gait
      steer(p, intents[i], step)
    }
    collide(players, fastest, pitch)
    return players.map((p, i) => advance(p, intents[i], steps[i], ownGait))
  }
}
