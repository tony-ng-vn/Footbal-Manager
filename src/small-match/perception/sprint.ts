import { DT } from '../../physics/types.ts'
import { flightThreshold, propulsion, type Running } from '../model.ts'

// A straight sprint can be entered at any speed. Integrate once per body, using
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
  return { speeds, distances, step }
}

const curves = new WeakMap<Running, ReturnType<typeof sprint>>()

function index(values: number[], target: number) {
  let low = 0, high = values.length - 1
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
  if (!curve) curves.set(body, curve = sprint(body))
  const { speeds, distances, step } = curve
  const start = velocity > 0 ? index(speeds, velocity) : 0
  const i = Math.floor(start), last = distances.length - 1
  const end = distances[i] + (start - i) * (distances[i + 1] - distances[i]) + metres
  return delay + (end >= distances[last]
    ? (last - start) * step + (end - distances[last]) / body.speed
    : (index(distances, end) - start) * step)
}
