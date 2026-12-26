import type { Sample } from './ball.ts'
import { sin, cos } from '../angles.ts'
import { TICK_HZ } from '../../types.ts'
import type { Belief, Point, Runner, Sight } from '../model.ts'

type Motion = Point & { vx: number, vy: number }
type Track<T> = { tick: number, seen: T }

function measured(p: Point, tick: number, last?: Track<Motion>): Motion {
  const seconds = last ? (tick - last.tick) / TICK_HZ : 0
  // Do not interpret a long gap or an official repositioning as a run.
  const rate = seconds > 0 && seconds <= .25 ? 1 / seconds : 0
  const from = last?.seen ?? p
  return { x: p.x, y: p.y, vx: (p.x - from.x) * rate, vy: (p.y - from.y) * rate }
}

// A short rolling forecast for both unseen travel and interception.
// No spin, future contacts or true ball velocity are available to the observer.
export function roll(ball: Motion, seconds: number, speed = Math.hypot(ball.vx, ball.vy)): Motion {
  const t = Math.min(seconds, speed / 1.5)
  const fraction = speed ? 1 - 1.5 * t / speed : 0
  const travel = t * (1 + fraction) / 2
  return { x: ball.x + travel * ball.vx, y: ball.y + travel * ball.vy,
    vx: ball.vx * fraction, vy: ball.vy * fraction }
}

// A lost runner is unlikely to keep going straight for very long.
// Account for time already extrapolated from the last sighting.
const runTime = (seconds: number, age: number) => Math.min(seconds, Math.max(0, .5 - age))

export function projectRun<T extends Runner>(p: T, seconds: number, age = 0): T {
  return advanceRun({ ...p }, seconds, age)
}

// Advance only a fresh copy. Sightings remain at their measured positions.
function advanceRun<T extends Runner>(p: T, seconds: number, age: number): T {
  const t = runTime(seconds, age)
  p.x += p.vx * t
  p.y += p.vy * t
  return p
}

// Recover the sighting rather than treating a forecast as an observation.
export const lastSeenX = (p: Belief['others'][number]) => p.x - p.vx * runTime(p.age, 0)

export type SensorMemory = {
  runners: Map<string, Track<Runner>>
  ball?: Track<Motion>
  samples?: Sample[]
  contactAt?: number
  restarting?: boolean
}

// The useful peripheral field narrows as the observer accelerates.
// A larger cosine threshold narrows the peripheral cone.
export const viewCutoff = (peripheral: number, speed: number) => -.35 + peripheral + .07 * speed

export function makeSensor(memory: SensorMemory = { runners: new Map() }, peripheral = 0,
    gaze?: { direction?: number }): (sight: Sight) => Belief {
  if (!Number.isFinite(peripheral)) throw new RangeError('Invalid peripheral offset')
  let sortedIds: string[] = []
  return ({ tick, self, others, ball: raw, ballHeight, restart, contactAt, justTouched, recovering, restrictedPlayer }) => {
    const { runners } = memory
    // A displacement spanning our own impact mixes incoming and outgoing
    // motion. Start as for a first sighting, even if the ball is now hidden.
    if (contactAt !== undefined && contactAt !== memory.contactAt) {
      memory.contactAt = contactAt
      memory.ball = undefined
      memory.samples = undefined
    }
    let { ball } = memory
    if (restart && !memory.restarting) runners.clear()
    memory.restarting = !!restart
    const direction = gaze?.direction ?? self.facing
    const fx = cos(direction), fy = sin(direction)
    const cutoff = viewCutoff(peripheral, Math.hypot(self.vx, self.vy))
    function visible(p: Point) {
      const x = p.x - self.x, y = p.y - self.y
      const d = Math.hypot(x, y)
      if (x * fx + y * fy < cutoff * d) return false
      for (const q of others) {
        if (q === p) continue
        const dx = q.x - self.x, dy = q.y - self.y
        if (!(Math.abs(dx * y - dy * x) < .24 * d)) continue
        const along = dx * x + dy * y
        if (along > 0 && along < d * d) return false
      }
      return true
    }

    for (const p of others) {
      if (!visible(p)) continue
      const { id, team, number, keeper, facing } = p
      runners.set(id, { tick, seen: { id, team, number, keeper, facing, ...measured(p, tick, runners.get(id)) } })
    }
    const belief: Belief = { tick, self: { ...self }, justTouched, recovering, restrictedPlayer, others: [] }
    if (gaze) belief.gaze = direction
    // The caller can edit or restore tracks between ticks, even at the same size.
    // Reuse only the order, never a previous belief or its runner objects.
    const ordered = sortedIds.length === runners.size && sortedIds.every(id => runners.get(id)?.seen.id === id)
    let cacheable = true
    for (const id of ordered ? sortedIds : runners.keys()) {
      const { tick: then, seen } = runners.get(id)!
      const age = (tick - then) / TICK_HZ
      if (age > 1.5) { runners.delete(id); continue }
      if (seen.id !== id) cacheable = false
      belief.others.push(advanceRun({ ...seen, age }, age, 0))
    }
    if (!ordered) {
      belief.others.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
      sortedIds = cacheable ? belief.others.map(p => p.id) : []
    }

    if (restart) {
      // The referee announces the spot. Only its public position is known.
      belief.restart = { ...restart, spot: { x: restart.spot.x, y: restart.spot.y } }
      memory.samples = undefined
      ball = { tick, seen: { ...belief.restart.spot, vx: 0, vy: 0 } }
    } else if (visible(raw)) {
      const prior = memory.samples?.at(-1)?.tick === tick - 1 ? memory.samples.slice(-2) : []
      memory.samples = ballHeight === undefined ? undefined : [...prior, { tick, x: raw.x, y: raw.y, z: ballHeight }]
      ball = { tick, seen: measured(raw, tick, ball) }
    }
    if (ball) {
      const age = (tick - ball.tick) / TICK_HZ
      if (age <= .85) belief.ball = { ...roll(ball.seen, age), age }
      else ball = undefined
    }
    memory.ball = ball
    return belief
  }
}
