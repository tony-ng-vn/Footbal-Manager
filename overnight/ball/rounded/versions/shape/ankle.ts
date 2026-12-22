import { DT, MASS, RADIUS, type Ball } from '../physics/types.ts'
import { OFFSET } from '../possession.ts'
import { bootRadius, contactDistance, type Pitch, type Boot, type Point } from './model.ts'
import { nearbyPost, postDeflection } from './rules/frame.ts'

// One effective boot per runner. Keep its displacement from the motor target
// in the physical state, so resuming a replay also resumes a loaded ankle.
export type Ankles = Map<number, Point>
export const give = .002 // metres of compliance around a sustained contact
export const bootHeight = .12

// The ball coordinate is bottom clearance. The nearest feature of the
// upright boot is the side, the flat top, or their common circular rim.
// The gap is measured along the outward normal, including at the rim.
export function bootSurface(x: number, y: number, z: number) {
  const d = Math.hypot(x, y)
  const radial = d - bootRadius, up = z + RADIUS - bootHeight
  if (radial <= 0 && up >= radial)
    return { gap: z - bootHeight, normal: { x: 0, y: 0, z: 1 } }
  if (up <= 0)
    return { gap: d - contactDistance, normal: { x: x / d, y: y / d, z: 0 } }
  const length = Math.hypot(radial, up)
  const k = radial / (d * length)
  return { gap: length - RADIUS, normal: { x: x * k, y: y * k, z: up / length } }
}

export function aboveBootSide(z: number) {
  return z + RADIUS > bootHeight
}

// Height is bottom-of-ball clearance. Allow only numerical error in
// the time of an upper-face crossing, independent of ankle compliance.
export function onBootTop(distance: number, z: number) {
  return distance <= bootRadius && Math.abs(z - bootHeight) <= 1e-9
}

// The same contact can span steps while an ankle yields to the ball.
export function separated(boot: Point, position: Ball['position']) {
  return position.z > bootHeight || Math.hypot(position.x - boot.x, position.y - boot.y) > contactDistance + give
}

// Two facing runners 64 cm apart can each fold a 40 cm reach back to 11 cm.
// A 6 m/s run plus a 6 rad/s turn at that reach sweeps at most 8.4 m/s.
const range = .29, deflectionSpeed = 8.4
const recoverySpeed = .65, recoveryRate = 15
const footMass = 2.5 // same effective mass as physics/strike.ts

export function recover(ankles: Ankles, feet: Boot[], ball: Ball, before: Boot[]) {
  const p = ball.position
  for (const [i, offset] of ankles) {
    const d = Math.hypot(offset.x, offset.y)
    // The spring must not chase a departing ball above the side.
    // Hold the offset while the unflexed boot would still overlap.
    // A new motor movement can still drive the boot into the ball.
    const x = before[i].x - p.x, y = before[i].y - p.y
    const loaded = p.z <= bootHeight && (Math.hypot(x, y) <= contactDistance + .00001 ||
      (aboveBootSide(p.z) && Math.hypot(x - offset.x, y - offset.y) <= contactDistance))
    const left = loaded ? 1 : Math.max(0, 1 - Math.min(recoveryRate * DT, recoverySpeed * DT / d))
    if (d * left < .0001) {
      ankles.delete(i)
      continue
    }
    offset.x *= left
    offset.y *= left
    const b = feet[i]
    feet[i] = { ...b, x: b.x + offset.x, y: b.y + offset.y }
  }
}

function limited(offset: Point, dx: number, dy: number, blocked = false) {
  const x = offset.x + dx, y = offset.y + dy
  // A runner can share pressure with another runner. A rigid post cannot
  // give at all, so the foot may have to fold all the way under the hip.
  // Let a folded ankle recover normally when it leaves the obstruction.
  const folded = offset.x * offset.x + offset.y * offset.y > range * range + 1e-12
  const scale = Math.min(1, (blocked || folded ? OFFSET : range) / Math.hypot(x, y))
  return { x: x * scale, y: y * scale }
}

function deflect(ankles: Ankles, feet: Boot[], i: number, dx: number, dy: number, blocked: boolean) {
  const b = feet[i], offset = ankles.get(i) ?? { x: 0, y: 0 }
  const next = limited(offset, dx, dy, blocked)
  feet[i] = { ...b, x: b.x + next.x - offset.x, y: b.y + next.y - offset.y }
  ankles.set(i, next)
}

// Keep a segment from the hip or previous boot to the new boot on the
// near side of the post. A rotating contact plane must not add speed.
function clearPost(ankles: Ankles, feet: Boot[], i: number, from: Point, field?: Pitch, start = from) {
  const b = feet[i]
  const correction = postDeflection(from, b, bootRadius, field)
  if (!correction) return
  const vx = b.x - start.x, vy = b.y - start.y
  const x = vx + correction.x, y = vy + correction.y
  const scale = Math.min(1, Math.hypot(vx, vy) / (Math.hypot(x, y) || 1))
  deflect(ankles, feet, i, scale * x - vx, scale * y - vy, true)
}

export function clearPosts(ankles: Ankles, feet: Boot[], before: Boot[], players: Point[], field?: Pitch) {
  for (let i = 0; i < feet.length; i++) {
    clearPost(ankles, feet, i, players[i], field, before[i])
    clearPost(ankles, feet, i, before[i], field)
  }
}

// When the commanded path cannot fit, yield the foot. Never move the ball
// to manufacture separation. The contact solver already applied the impulse.
export function yieldToBall(ankles: Ankles, feet: Boot[], { position: p }: Ball, field?: Pitch) {
  if (p.z > bootHeight) return
  for (const [i, b] of feet.entries()) {
    const x = b.x - p.x, y = b.y - p.y
    if (x*x + y*y >= (contactDistance - give) ** 2) continue
    const d = Math.hypot(x, y)
    if (!d || onBootTop(d, p.z)) continue
    const k = Math.min(deflectionSpeed * DT, contactDistance - give - d) / d
    const blocked = !!nearbyPost(p, RADIUS + deflectionSpeed * DT, field)
    deflect(ankles, feet, i, x * k, y * k, blocked)
    clearPost(ankles, feet, i, b, field)
  }
}

// For a rebound in this same interval, use the equal and opposite impulse
// on the boot. Pivot the remaining sweep about the instant of impact. A
// powered swing can absorb recoil before it pushes the leg back.
export function recoil(start: Boot[], end: Boot[], offset: Point | undefined, t: number, i: number,
  change: Point, normal: Point, swing?: Point) {
  const h = (1 - t) * DT
  if (h <= 1e-9) return
  const a = start[i], b = end[i]
  let vx = -change.x * MASS / footMass, vy = -change.y * MASS / footMass
  if (swing) {
    const dx = (b.x - a.x) / DT, dy = (b.y - a.y) / DT
    const back = Math.min(0, (swing.x + vx - dx) * normal.x + (swing.y + vy - dy) * normal.y)
    vx = back * normal.x
    vy = back * normal.y
  }
  if (!vx && !vy) return
  offset ??= { x: 0, y: 0 }
  const next = limited(offset, vx * h, vy * h)
  const x = next.x - offset.x, y = next.y - offset.y
  start[i] = { ...a, x: a.x - x * t / (1 - t), y: a.y - y * t / (1 - t) }
  end[i] = { ...b, x: b.x + x, y: b.y + y }
}
