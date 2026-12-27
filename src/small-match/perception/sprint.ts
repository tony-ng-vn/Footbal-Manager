import { DT } from '../../physics/types.ts'
import { flightThreshold, propulsion, type Running } from '../model.ts'

// A straight sprint can be entered at any speed. Integrate once per curve, using
// the fraction of a gait cycle with a planted boot for the mean acceleration.
function sprint(body: Running) {
  const speeds = [0], distances = [0]
  // Keep the table bounded even for custom profiles with very low acceleration.
  const step = Math.max(DT, body.speed / body.acceleration / 240)
  let v = 0, x = 0
  while (v < body.speed * (1 - 1e-8)) {
    const planted = 1 - 2 * Math.asin(flightThreshold(v)) / Math.PI
    v += body.acceleration * step * propulsion(v, body.speed) * planted
    x += v * step
    speeds.push(v)
    distances.push(x)
  }
  return { speed: body.speed, acceleration: body.acceleration, speeds, distances, step,
    bySpeed: bounds(speeds), byDistance: bounds(distances) }
}

const curves = new WeakMap<Running, ReturnType<typeof sprint>>()
// Separate bodies often have identical running limits. Keep just the most
// recently built curve available for reuse without retaining any player.
let recent: ReturnType<typeof sprint> | undefined

function bounds(values: number[]) {
  const last = values.length - 1, count = Math.min(last, 2048)
  const scale = count / values[last]
  if (last < 2 || last > 65535 || !Number.isFinite(scale) || scale <= 0) return
  const lower = new Uint16Array(count + 1)
  // Multiply samples and queries by the same scale. A sample strictly below
  // a bin edge must precede every query in that bin, even after rounding.
  let i = 0
  for (let bin = 1; bin < count; bin++) {
    while (i < last - 1 && values[i + 1] * scale < bin) i++
    lower[bin] = i
  }
  lower[count] = last - 1
  return { lower, scale }
}

function index(values: number[], target: number, table: ReturnType<typeof bounds>) {
  let low = 0, high = values.length - 1
  if (table && target >= 0 && target < values[high]) {
    const bin = Math.floor(target * table.scale)
    if (bin + 1 < table.lower.length) {
      low = table.lower[bin]
      high = table.lower[bin + 1] + 1
    }
  }
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (values[mid] <= target) low = mid
    else high = mid
  }
  return low + (target - values[low]) / (values[high] - values[low])
}

export function sprintTime(body: Running, velocity: number, metres: number) {
  // Braking against existing momentum still gets the full acceleration budget.
  const delay = Math.max(0, -velocity / body.acceleration)
  if (velocity < 0) metres += velocity * velocity / (2 * body.acceleration)
  if (velocity >= body.speed * (1 - 1e-8)) return delay + metres / body.speed
  let curve = curves.get(body)
  if (!curve) {
    if (!recent || recent.speed !== body.speed || recent.acceleration !== body.acceleration) recent = sprint(body)
    curves.set(body, curve = recent)
  }
  const { speeds, distances, step } = curve
  const start = velocity > 0 ? index(speeds, velocity, curve.bySpeed) : 0
  const i = Math.floor(start), last = distances.length - 1
  const end = distances[i] + (start - i) * (distances[i + 1] - distances[i]) + metres
  return delay + (end >= distances[last]
    ? (last - start) * step + (end - distances[last]) / body.speed
    : (index(distances, end, curve.byDistance) - start) * step)
}
