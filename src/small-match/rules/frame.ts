import { RADIUS, type Ball, type Vec } from '../../physics/types.ts'
import { field as small, type Pitch, type Point } from '../model.ts'

type Member = { part: 'post' | 'bar', min: Vec, max: Vec }
export type FrameHit = { part: Member['part'], fraction: number, position: Vec, normal: Vec, resting?: boolean }
// Rectangular stock, matching match-view/ground.ts. The mouth is the clear
// opening. Subtract the ball radius in z because positions store clearance.
const postHalfWidth = .05
function goalMembers(field: Pitch) {
  const end = field.length / 2, half = field.goalWidth / 2, height = field.goalHeight
  const members: Member[] = []
  for (const line of [-end, end]) {
    for (const y of [-half - .1, half]) {
      members.push({ part: 'post',
        min: { x: line - postHalfWidth, y, z: -RADIUS },
        max: { x: line + postHalfWidth, y: y + .1, z: height - RADIUS } })
    }
    members.push({ part: 'bar',
      min: { x: line - .055, y: -half - .1, z: height - RADIUS },
      max: { x: line + .055, y: half + .1, z: height + .11 - RADIUS } })
  }
  return members
}

const axes = ['x', 'y', 'z'] as const

function separation(position: Vec, { min, max }: Member) {
  const offset = (k: keyof Vec) => position[k] - Math.max(min[k], Math.min(max[k], position[k]))
  const x = offset('x'), y = offset('y'), z = offset('z')
  const distance = Math.sqrt(x*x + y*y + z*z)
  if (distance) return { distance, normal: { x: x / distance, y: y / distance, z: z / distance } }
}

// The upright is the same solid surface for a ball and a runner. The
// crossbar clears the runner disc. Only a nearby post can constrain it.
export function nearbyPost(p: Point, reach: number, field: Pitch = small) {
  const end = field.length / 2, half = field.goalWidth / 2
  if (Math.abs(Math.abs(p.x) - end) >= postHalfWidth + reach ||
    Math.abs(Math.abs(p.y) - (half + postHalfWidth)) >= postHalfWidth + reach) return
  for (const member of goalMembers(field)) {
    if (member.part !== 'post') continue
    const hit = separation({ x: p.x, y: p.y, z: 0 }, member)
    if (hit && hit.distance < reach) return { ...hit, member }
    // An invalid initial centre inside the upright can separate gradually.
    if (!hit) return { member, distance: 0, normal: { x: -Math.sign(p.x), y: 0, z: 0 } }
  }
}

// Sweep a sphere against a box. Between crossings of its face planes, the
// nearest feature stays fixed and squared distance is a quadratic. This
// preserves glancing rebounds around edges and corners of the frame.
function sweep(a: Vec, b: Vec, member: Member, radius = RADIUS): FrameHit | undefined {
  const { min, max, part } = member
  const cuts = [0, 1]
  const v = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
  for (const k of axes) {
    if (Math.max(a[k], b[k]) < min[k] - radius || Math.min(a[k], b[k]) > max[k] + radius) return
    if (!v[k]) continue
    for (const plane of [min[k], max[k]]) {
      const t = (plane - a[k]) / v[k]
      if (t > 0 && t < 1) cuts.push(t)
    }
  }
  cuts.sort((x, y) => x - y)
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1], hi = cuts[i]
    if (hi === lo) continue
    let speed2 = 0, dot = 0, gap = -radius * radius
    for (const k of axes) {
      const mid = a[k] + (lo + hi) * .5 * v[k]
      if (mid >= min[k] && mid <= max[k]) continue
      const d = a[k] + lo * v[k] - (mid < min[k] ? min[k] : max[k])
      speed2 += v[k] * v[k]
      dot += d * v[k]
      gap += d * d
    }
    const disc = dot * dot - speed2 * gap
    // Ignore separating and exactly tangent paths, allowing for roundoff.
    if (dot >= 0 || disc <= 1e-15 * speed2) continue
    const t = lo + Math.max(0, gap) / (Math.sqrt(disc) - dot)
    if (t > hi) continue
    const position = { x: a.x + t * v.x, y: a.y + t * v.y, z: a.z + t * v.z }
    const contact = separation(position, member)
    if (contact) return { part, fraction: t, position, normal: contact.normal }
  }
}

// A tangent plane extends beyond a corner. Constrain the foot only if its
// segment actually enters the same rounded clearance envelope as the ball.
export function postDeflection(from: Point, to: Point, radius: number, field: Pitch = small) {
  const dx = to.x - from.x, dy = to.y - from.y
  const post = nearbyPost(from, radius + Math.abs(dx) + Math.abs(dy), field)
  if (!post) return
  const { normal, distance, member } = post
  const depth = radius - distance - dx * normal.x - dy * normal.y
  if (depth <= 1e-12) return
  if (!sweep({ x: from.x, y: from.y, z: 0 }, { x: to.x, y: to.y, z: 0 }, member, radius)) return
  return { x: normal.x * depth, y: normal.y * depth }
}

// Infinite-mass limit of physics/strike.ts. For a thin shell, cancelling
// tangential slip takes 2/5 of the slip speed as a velocity impulse. Cap
// this by Coulomb friction. Material coefficients are provisional.
const restitution = .72, friction = .24
export function frameImpulse({ velocity: v, spin: w }: Ball, n: Vec, bounce: number) {
  const closing = -(v.x*n.x + v.y*n.y + v.z*n.z)
  // Resolve a ball resting on the top face as support, not repeated impacts.
  if (closing <= 1e-7) return false
  const push = (1 + bounce) * closing
  const x = v.x + closing*n.x + RADIUS * (n.y*w.z - n.z*w.y)
  const y = v.y + closing*n.y + RADIUS * (n.z*w.x - n.x*w.z)
  const z = v.z + closing*n.z + RADIUS * (n.x*w.y - n.y*w.x)
  const grip = Math.min(.4, friction * push / (Math.sqrt(x*x + y*y + z*z) || 1))
  v.x += push*n.x - grip*x
  v.y += push*n.y - grip*y
  v.z += push*n.z - grip*z
  const spin = 1.5 * grip / RADIUS
  w.x += spin * (n.y*z - n.z*y)
  w.y += spin * (n.z*x - n.x*z)
  w.z += spin * (n.x*y - n.y*x)
  return true
}

// The engine supplies its own integrator. Test real closing motion before
// choosing the winner: a separating graze must not hide an adjacent face.
export function frameImpact(ball: Ball, free: Ball, duration: number, before: number,
  travel: (ball: Ball, seconds: number) => Ball, field: Pitch = small) {
  const end = field.length / 2
  const a = ball.position, b = free.position
  if (Math.max(Math.abs(a.x), Math.abs(b.x)) < end - .055 - RADIUS) return
  let first: { frame: FrameHit, ball: Ball, incomingSpin: Vec } | undefined
  let grazing = false
  for (const member of goalMembers(field)) {
    const hit = sweep(a, b, member)
    if (!hit || hit.fraction >= before) continue
    const at = travel(ball, duration * hit.fraction)
    const incomingSpin = { ...at.spin }
    if (!frameImpulse(at, hit.normal, restitution)) {
      grazing = true
      continue
    }
    at.position = { ...hit.position }
    first = { frame: hit, ball: at, incomingSpin }
    before = hit.fraction
  }
  if (first || !grazing || before <= 1) return first

  // A tangent ball can accelerate back into the surface during a substep.
  // Apply resting support only to real overlap at the end of the chord.
  const at = travel(ball, duration)
  const incomingSpin = { ...at.spin }
  for (const member of goalMembers(field)) {
    const contact = separation(at.position, member)
    if (!contact || contact.distance >= RADIUS - 1e-12) continue
    const { normal, distance } = contact
    for (const k of axes) at.position[k] += normal[k] * (RADIUS - distance)
    frameImpulse(at, normal, 0)
    first = { ball: at, incomingSpin, frame: { fraction: 1, resting: true,
      normal, position: { ...at.position }, part: member.part } }
  }
  return first
}

// A return before the previous impact has cleared can press a foot and
// the same fixed member against the ball at once. Only already struck
// members can support load. A near miss never creates a new contact.
export function supportFaces(at: Vec, prior: FrameHit[] | undefined, band: number, field: Pitch = small) {
  if (!prior) return []
  const faces: Vec[] = []
  for (const member of goalMembers(field)) {
    if (!prior.some(h => h.part === member.part)) continue
    const gap = separation(at, member)
    if (gap && gap.distance <= RADIUS + band) faces.push(gap.normal)
  }
  return faces
}
