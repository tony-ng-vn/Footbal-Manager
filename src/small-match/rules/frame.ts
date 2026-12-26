import { RADIUS, type Ball, type Vec } from '../../physics/types.ts'
import { field as small, type Pitch, type Point } from '../model.ts'

type Member = { part: 'post' | 'bar', min: Vec, max: Vec }
export type FrameHit = { part: Member['part'], fraction: number, position: Vec, normal: Vec, resting?: boolean }
// Positions store ground clearance, so subtract the ball radius from the visible frame height.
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

// Between face crossings the nearest feature is fixed, making squared distance quadratic.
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

// Check the rounded corner because the tangent plane extends past it.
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

// Thin shell against a fixed frame. Cancelling slip needs 2/5 of its speed before friction limits.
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

// A separating graze must not hide a closing hit on an adjacent face.
export function frameImpact(ball: Ball, free: Ball, duration: number, before: number,
  travel: (ball: Ball, seconds: number) => Ball, field: Pitch = small) {
  const end = field.length / 2
  const a = ball.position, b = free.position
  if (Math.max(Math.abs(a.x), Math.abs(b.x)) < end - .055 - RADIUS) return
  let first: { frame: FrameHit, ball: Ball, incomingSpin: Vec } | undefined
  let grazing = false
  const members = goalMembers(field)
  for (const member of members) {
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

  // Acceleration can press a tangent ball into the frame by the end of the step.
  const at = travel(ball, duration)
  const incomingSpin = { ...at.spin }
  for (const member of members) {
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

// Only a previously struck member can support the ball against a foot on a rebound.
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
