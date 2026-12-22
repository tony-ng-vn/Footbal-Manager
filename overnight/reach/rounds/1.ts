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

export function passTime(metres: number, swing: number) {
  const path = track(Math.round(10 * swing))
  if (metres > path[path.length - 1]) return
  let lo = 0, hi = path.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (path[mid] < metres) lo = mid + 1
    else hi = mid
  }
  return lo * DT
}
