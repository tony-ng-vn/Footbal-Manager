import { footMass } from '../physics/strike.ts'
import { DT, MASS, RADIUS, type Ball } from '../physics/types.ts'
import { OFFSET, running, limits, type Runner, bootHeight, bootRadius, contactDistance, type Pitch, type Boot, type Point } from './model.ts'
import { nearbyPost, postDeflection } from './rules/frame.ts'

// Preserve boot displacement from the motor target across physics steps.
export type Ankles = Map<number, Point>
export const give = .002 // metres of compliance around a sustained contact
export { bootHeight }

// The same contact can span steps while an ankle yields to the ball.
export function separated(boot: Point, position: Ball['position']) {
  return position.z > bootHeight || Math.hypot(position.x - boot.x, position.y - boot.y) > contactDistance + give
}

// Two facing runners 64 cm apart can each fold a 40 cm reach back to 11 cm.
const range = .29
const recoverySpeed = .65, recoveryRate = 15

export function recover(ankles: Ankles, feet: Boot[], ball: Ball, before: Boot[]) {
  const p = ball.position
  for (const [i, offset] of ankles) {
    const d = Math.hypot(offset.x, offset.y)
    // A return spring must not hammer a ball that's still pinned.
    const loaded = p.z <= bootHeight && Math.hypot(before[i].x - p.x, before[i].y - p.y) <= contactDistance + .00001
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
  // A fixed post cannot share displacement with a yielding foot.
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

// Keep the boot on the near side of the post from both the hip and the previous boot.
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

// Yield the foot when the requested path cannot fit around the stationary ball.
export function yieldToBall(ankles: Ankles, feet: Boot[], { position: p }: Ball, field?: Pitch, players?: Runner[]) {
  if (p.z > bootHeight) return
  for (const [i, b] of feet.entries()) {
    const x = b.x - p.x, y = b.y - p.y
    if (x*x + y*y >= (contactDistance - give) ** 2) continue
    const d = Math.hypot(x, y)
    if (!d) continue
    // The foot can sweep at running speed plus rotation about the pelvis.
    const body = players ? limits(players[i]) : running
    const deflectionSpeed = body.speed + OFFSET * body.turn
    const k = Math.min(deflectionSpeed * DT, contactDistance - give - d) / d
    const blocked = !!nearbyPost(p, RADIUS + deflectionSpeed * DT, field)
    deflect(ankles, feet, i, x * k, y * k, blocked)
    clearPost(ankles, feet, i, b, field)
  }
}

// Pivot the remaining sweep at impact. A powered swing can absorb recoil before the leg moves.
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
