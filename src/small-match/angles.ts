import type { Point } from './model.ts'

// The last bit of native trig differs between Chrome and Node. Contacts
// amplify that difference. Use only IEEE arithmetic on bounded match angles.
// Reduce to [-pi/4, pi/4] and evaluate sine and cosine by their series.
const half = Math.PI / 2
function axis(radians: number, offset: number) {
  const turn = Math.round(radians / half)
  const x = radians - turn * half
  const q = (turn + offset) & 3
  const u = -x * x
  const value = q & 1
    ? 1 + u * (1/2 + u * (1/24 + u * (1/720 + u * (1/40320 + u * (1/3628800 +
        u * (1/479001600 + u * (1/87178291200 + u/20922789888000)))))))
    : x * (1 + u * (1/6 + u * (1/120 + u * (1/5040 + u * (1/362880 + u * (1/39916800 +
        u * (1/6227020800 + u * (1/1307674368000 + u/355687428096000))))))))
  return q >= 2 ? -value : value
}

export const sin = (radians: number) => axis(radians, 0)
export const cos = (radians: number) => axis(radians, 1)

// Halve the first octant twice so the alternating series has |t| <= .199.
export function atan2(y: number, x: number) {
  if (!y) return x < 0 || Object.is(x, -0) ? (Object.is(y, -0) ? -Math.PI : Math.PI) : y
  const ax = Math.abs(x), ay = Math.abs(y)
  let t = Math.min(ax, ay) / Math.max(ax, ay)
  t /= 1 + Math.sqrt(1 + t*t)
  t /= 1 + Math.sqrt(1 + t*t)
  const u = -t*t
  let a = 4 * t * (1 + u * (1/3 + u * (1/5 + u * (1/7 + u * (1/9 + u * (1/11 +
    u * (1/13 + u * (1/15 + u * (1/17 + u * (1/19 + u/21))))))))))
  if (ay > ax) a = half - a
  if (x < 0) a = Math.PI - a
  return y < 0 ? -a : a
}

export const angle = (from: Point, to: Point) => atan2(to.y - from.y, to.x - from.x)
export const wrap = (a: number) => atan2(sin(a), cos(a))
