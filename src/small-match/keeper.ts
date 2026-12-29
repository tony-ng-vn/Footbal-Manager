import { DT, MASS, RADIUS, add, dot, dryPitch, magnitude, scaled, type Ball, type Vec } from '../physics/types.ts'
import { bootCrossing, impact, passive } from '../physics/strike.ts'
import { TICK_HZ } from '../types.ts'
import { limit, type Belief, type Direction, type Intent, type MarkedPitch, type Runner } from './model.ts'
import { estimateBall, type Sample } from './perception/ball.ts'
import { advance } from './turf.ts'

const extension = .64
const chest = 1.05
export type Crossing = Vec & { tick: number, eta: number, vx: number, vy: number, vz: number }
export type Response = { previous?: Intent, queue: Intent[] }

// One interval to measure motion and three more to respond. Delay the feet and
// reach together. Neither the true launch velocity nor the shooter's aim is known.
export function respond(view: Belief, samples: Sample[] | undefined, intent: Intent,
  sign: Direction, pitch: MarkedPitch, memory: Response): Intent {
  const { self, ball, tick } = view
  const approaching = samples && ball && !ball.age && !view.restart && !view.justTouched &&
    sign * ball.vx < -1.5 && sign * (ball.x - self.x) > 0
  const time = approaching ? (self.x - ball.x) / ball.vx : Infinity
  if (!approaching || time > 2.1 || Math.abs(ball.y + ball.vy * time) >= 9 ||
      pitch.length / 2 + sign * self.x > pitch.boxDepth) {
    memory.queue.length = 0
    memory.previous = intent
    return intent
  }
  if (time < 1.1) {
    const estimate = estimateBall(ball, samples) ?? {
      position: { x: ball.x, y: ball.y, z: 0 }, velocity: { x: ball.vx, y: ball.vy, z: 0 },
      spin: { x: 0, y: 0, z: 0 }
    }
    const x = self.x + sign * extension
    let eta = 0
    while (sign * (estimate.position.x - x) > 0 && eta < 1.3) {
      advance(estimate, dryPitch)
      eta += DT
    }
    const { position, velocity } = estimate
    if (eta < 1.3) intent = { ...intent, reach: { tick, eta, x, y: position.y,
      z: position.z + RADIUS, vx: velocity.x, vy: velocity.y, vz: velocity.z } }
  }
  memory.queue.push(intent)
  if (memory.queue.length > .2 * TICK_HZ - 1) return memory.queue.shift()!
  return memory.previous?.swing === 0 ? memory.previous : {
    action: 'hold', target: { x: self.x, y: self.y }, facing: self.facing, swing: 0, reason: 'Set for the incoming ball.'
  }
}

export type Dive = { hand: Vec, lean: number, speed: number }
export function ready(): Dive {
  return { hand: { x: 0, y: 0, z: chest }, lean: 0, speed: 0 }
}

export type Surface = {
  index: number, sign: Direction, start: Vec, delta: Vec, radius: number, strain?: number, line?: Crossing
}

// Torso and glove move relative to the same running base. A reversal has
// to arrest the previous dive before the shoulder can move the other way.
export function reach(index: number, p: Runner, line: Crossing | undefined, sign: Direction,
  state: Dive, now: number, surfaces: Surface[]) {
  const shift = line ? (p.x + sign * extension - line.x) / (line.vx || 1) : 0
  const eta = line ? line.eta + shift - (now - line.tick / TICK_HZ) : Infinity
  const active = line && eta >= -.1 && eta < .62
  const y = active ? line.y + line.vy * shift - p.y : 0
  const z = active ? Math.max(RADIUS, Math.min(2.48, line.z + line.vz * shift)) : chest
  const lead = y - p.vy * Math.max(0, Math.min(.25, eta))
  const wanted = limit(lead - limit(lead, .76), 1.03)
  const before = state.lean
  state.speed += limit(limit((wanted - before) * 9, 3.6) - state.speed, 18 * DT)
  state.lean = limit(before + state.speed * DT, 1.03)
  const dy = y - state.lean, dz = z - chest
  const scale = Math.max(1, Math.hypot(dy / .95, dz / (dz < 0 ? 1.18 : 1.39)))
  const uy = state.lean + dy / scale - state.hand.y, uz = chest + dz / scale - state.hand.z
  const step = Math.min(1, 5.4 * DT / (Math.hypot(uy, uz) || 1))
  const dx = p.vx * DT, drift = p.vy * DT
  const start = { x: p.x - dx, y: p.y - drift + before, z: chest }
  if (active) {
    surfaces.push({ index, sign, radius: .16, line,
      start: { x: start.x + sign * extension, y: p.y - drift + state.hand.y, z: state.hand.z },
      delta: { x: dx, y: drift + step * uy, z: step * uz },
      strain: Math.hypot((state.hand.y + step * uy) / 2, (state.hand.z + step * uz - chest) / 1.65) })
  }
  state.hand.y += step * uy
  state.hand.z += step * uz
  // A passive chest can block an elevated ball even before the hands react.
  surfaces.push({ index, sign, start, radius: .28, delta: { x: dx, y: drift + state.lean - before, z: 0 } })
}

// Keep a square block when the projected ball straddles the centre line.
// Elsewhere prefer a forward, wide rebound while the hand has leverage.
function palm(line: Crossing, sign: Direction, pitch: MarkedPitch, hand: Vec, normal: Vec, keeperY: number) {
  if (Math.abs(line.y) <= RADIUS) return normal
  const side = Math.sign(line.y)
  const depth = pitch.length / 2 + sign * line.x
  const toPost = pitch.goalWidth / 2 - Math.abs(line.y)
  const stretched = side * (line.y - keeperY) >= toPost
  let best = 0, face = normal, inPlay = false
  for (const tilt of [.25, .35, .45, .55, .75, .9, 1, 1.15, 1.3]) {
    const axis = { x: sign, y: side * tilt, z: 0 }
    const candidate = scaled(axis, 1 / magnitude(axis))
    // A fingertip contact has little leverage to change the face.
    if (dot(normal, candidate) < .5) continue
    const estimate = { position: { x: line.x, y: line.y, z: line.z - RADIUS },
      velocity: { x: line.vx, y: line.vy, z: line.vz }, spin: { x: 0, y: 0, z: 0 } }
    if (!impact(estimate, hand, candidate, .34, .32)) continue
    const forward = sign * estimate.velocity.x, wide = side * estimate.velocity.y
    if (wide <= 0 || (forward < 0 && wide * depth < -forward * (toPost + .7))) continue
    // When reaching farther than the remaining gap to the post, or unable
    // to push upfield, turn the ball around the post if the angle permits.
    const upfield = !stretched && forward >= 0
    const clearance = upfield ? wide + forward : wide - forward
    if (upfield !== inPlay ? upfield : clearance > best) {
      inPlay = upfield
      best = clearance
      face = candidate
    }
  }
  return face
}

export function block(surface: Surface, keeper: Runner, pitch: MarkedPitch, ball: Ball, free: Ball,
  elapsed: number, first: number, travel: (ball: Ball, dt: number) => Ball) {
  const { start, delta, sign, strain } = surface
  if (Math.abs(start.x - ball.position.x) > 1) return
  const rel = add(add(ball.position, start, -1), delta, -elapsed)
  rel.z += RADIUS
  const path = add(add(free.position, ball.position, -1), delta, elapsed - 1)
  const u = bootCrossing(RADIUS + surface.radius, rel.x, rel.y, path.x, path.y, rel.z, path.z)
  if (u > 1 || u >= first) return
  const at = travel(ball, u * (1 - elapsed) * DT)
  const depth = pitch.length / 2 + sign * at.position.x
  if (depth < 0 || depth > pitch.boxDepth || Math.abs(at.position.y) > pitch.boxWidth / 2) return
  const offset = add(rel, path, u)
  const length = magnitude(offset)
  if (length < 1e-8) return
  let normal = scaled(offset, 1 / length)
  const foot = scaled(delta, 1 / DT)
  const closing = add(foot, at.velocity, -1)
  const speed = magnitude(closing), centre = dot(normal, closing) / (speed || 1)
  if (centre <= 0) return
  let save: 'catch' | 'parry' | 'torso'
  if (strain === undefined) {
    if (!impact(at, foot, normal, passive.rebound, passive.friction)) return
    save = 'torso'
  } else {
    // Provisional absorption work of 300 N over 30 cm, reduced at full
    // extension and on glancing contacts. Compare in the moving hand frame.
    const work = 90 * Math.max(0, 1 - strain ** 2) * centre ** 4
    if (.5 * MASS * speed ** 2 <= work && normal.x * sign > 0) {
      at.velocity = { x: keeper.vx, y: keeper.vy, z: 0 }
      at.spin = { x: 0, y: 0, z: 0 }
      save = 'catch'
    } else {
      const face = palm(surface.line!, sign, pitch, foot, normal, keeper.y)
      if (impact(at, foot, face, .34, .32)) normal = face
      else if (!impact(at, foot, normal, .34, .32)) return
      save = 'parry'
    }
  }
  return { u, ball: at, normal, foot, save }
}
