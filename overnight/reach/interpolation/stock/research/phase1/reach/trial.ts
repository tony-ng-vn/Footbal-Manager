import { impact } from '../../../src/physics/strike.ts'
import { DT } from '../../../src/physics/types.ts'
import { advance } from '../../../src/small-match/turf.ts'

const tracks: number[][] = []
const dry = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } } as const
function track(i: number) {
  if (tracks[i]) return tracks[i]
  const zero = { x: 0, y: 0, z: 0 }
  const ball = { position: { ...zero }, velocity: { ...zero }, spin: { ...zero } }
  impact(ball, { ...zero, x: i / 10 }, { ...zero, x: 1 })
  const path = [0]
  while (ball.velocity.x > 0) {
    advance(ball, dry)
    path.push(ball.position.x)
  }
  return tracks[i] = path
}

function interpolatedRange(swing: number) {
  const speed = swing * 10, i = Math.floor(speed), mix = speed - i
  const a = track(i).at(-1)!
  if (!mix) return a
  const b = track(i + 1).at(-1)!
  const curvature = i ? track(i - 1).at(-1)! - 2 * a + b : a - 2 * b + track(i + 2).at(-1)!
  return a + mix * (b - a) - .5 * mix * (1 - mix) * curvature
}

export function stop(swing: number) { const end = interpolatedRange(swing); return Math.max(0, end - 5e-6 * Math.max(1, end)) }

export function passTime(metres: number, swing: number) {
  const speed = swing * 10, i = Math.floor(speed), mix = speed - i
  const a = track(i), b = mix ? track(i + 1) : a
  function at(step: number) {
    const x = a[Math.min(step, a.length - 1)]
    return x + mix * (b[step] - x)
  }
  let lo = 0, hi = b.length - 1
  if (metres > stop(swing)) return
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (at(mid) < metres) lo = mid + 1
    else hi = mid
  }
  return lo * DT
}
