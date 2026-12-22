// Turn recorded contacts into the moments a body has to be ready for.
import { RADIUS } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import type { Touch } from '../../src/body/natural.ts'

export function touchesOf(frames: any[], events: any[], id: string): Touch[] {
  const out: Touch[] = []
  for (const e of events) {
    if (e.player !== id || !['touch', 'strike', 'second-touch'].includes(e.kind)) continue
    const i = Math.floor(e.time * TICK_HZ), a = frames[i]?.ball, b = frames[i + 1]?.ball
    if (!a || !b) continue
    const t = e.time * TICK_HZ - i, dt = 1 / TICK_HZ
    const before = t > .15 ? [(e.position.x - a.x) / t / dt, (e.position.y - a.y) / t / dt]
      : [(a.x - frames[Math.max(0, i - 1)].ball.x) / dt, (a.y - frames[Math.max(0, i - 1)].ball.y) / dt]
    const c = frames[Math.min(frames.length - 1, i + 2)].ball
    const after = 1 - t > .15 ? [(b.x - e.position.x) / (1 - t) / dt, (b.y - e.position.y) / (1 - t) / dt] : [(c.x - b.x) / dt, (c.y - b.y) / dt]
    const x = after[0] - before[0], y = after[1] - before[1], l = Math.hypot(x, y) || 1
    const touch = { time: e.time, x: e.position.x, y: e.position.y, height: a.z + t * (b.z - a.z) + RADIUS,
      nx: x / l, ny: y / l, speed: Math.hypot(after[0], after[1]), strike: e.kind === 'strike' && e.speed > 6 }
    const last = out.at(-1)
    // Two contacts within one step are the same foot staying on the ball.
    if (last && touch.time - last.time < .16) { if (touch.strike) out[out.length - 1] = touch; continue }
    out.push(touch)
  }
  return out
}
