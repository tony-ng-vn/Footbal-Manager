import type { Sample } from './ball.ts'
import { sin, cos } from '../angles.ts'
import { TICK_HZ } from '../../types.ts'
import { length2D, outfieldRun, type Belief, type Point, type Runner, type Sight } from '../model.ts'

type Motion = Point & { vx: number, vy: number }
type Track<T> = { tick: number, seen: T }

const byId = (a: Runner, b: Runner) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0

function measured(p: Point, tick: number, last?: Track<Motion>): Motion {
  const seconds = last ? (tick - last.tick) / TICK_HZ : 0
  // Do not interpret a long gap or an official repositioning as a run.
  const rate = seconds > 0 && seconds <= .25 ? 1 / seconds : 0
  const from = last?.seen ?? p
  return { x: p.x, y: p.y, vx: (p.x - from.x) * rate, vy: (p.y - from.y) * rate }
}

// Forecast a roll without access to spin or true ball velocity.
export function roll(ball: Motion, seconds: number, speed = Math.hypot(ball.vx, ball.vy)): Motion {
  const t = Math.min(seconds, speed / 1.5)
  const fraction = speed ? 1 - 1.5 * t / speed : 0
  const travel = t * (1 + fraction) / 2
  return { x: ball.x + travel * ball.vx, y: ball.y + travel * ball.vy,
    vx: ball.vx * fraction, vy: ball.vy * fraction }
}

// Limit total extrapolation from the last sighting, including time already unseen.
const runTime = (seconds: number, age: number) => Math.min(seconds, Math.max(0, .5 - age))

// Advance only a fresh copy. The next measurement still needs the original sighting.
function advanceRun<T extends Runner>(copy: T, t: number): T {
  copy.x += copy.vx * t
  copy.y += copy.vy * t
  return copy
}

export function projectRun<T extends Runner>(p: T, seconds: number, age = 0): T {
  return advanceRun({ ...p }, runTime(seconds, age))
}

// Only sensor-owned sightings have this fixed shape. A policy may retain or edit the copy.
function privateTrack(seen: Runner, age: number): Belief['others'][number] {
  const { id, team, number, keeper, facing, x, y, vx, vy } = seen
  return { id, team, number, keeper, facing, x, y, vx, vy, age }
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

// A higher cosine threshold narrows peripheral vision at speed.
export const viewCutoff = (peripheral: number, speed: number) => -.35 + peripheral + .07 * speed

export function makeSensor(memory: Partial<SensorMemory> = {}, peripheral = 0,
    gaze?: { direction?: number }): (sight: Sight) => Belief {
  if (!Number.isFinite(peripheral)) throw new RangeError('Invalid peripheral offset')
  // A caller can retain or replace any track in a supplied map. Only reuse our own.
  let local: Map<string, Track<Runner>> | undefined
  let ordered: Track<Runner>[] | undefined
  return ({ tick, self, others, ball: raw, ballHeight, holder, heldFor, restart, contactAt, justTouched, recovering, restrictedPlayer }) => {
    const runners = memory.runners ?? (local ??= new Map())
    // A displacement spanning a felt impact mixes incoming and outgoing motion.
    if (contactAt !== undefined && contactAt !== memory.contactAt) {
      memory.contactAt = contactAt
      memory.ball = undefined
      memory.samples = undefined
    }
    let { ball } = memory
    if (restart && !memory.restarting) {
      runners.clear()
      ordered = undefined
    }
    memory.restarting = !!restart
    const direction = gaze?.direction ?? self.facing
    const fx = cos(direction), fy = sin(direction)
    const cutoff = viewCutoff(peripheral, Math.hypot(self.vx, self.vy))
    function visible(p: Point) {
      const x = p.x - self.x, y = p.y - self.y
      const d = length2D(x, y)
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
      const last = runners.get(id)
      const { x, y, vx, vy } = measured(p, tick, last)
      if (runners === local && last) {
        last.tick = tick
        const { seen } = last
        seen.team = team
        seen.number = number
        seen.keeper = keeper
        seen.facing = facing
        seen.x = x
        seen.y = y
        seen.vx = vx
        seen.vy = vy
      } else {
        runners.set(id, { tick, seen: { id, team, number, keeper, facing, x, y, vx, vy } })
        ordered = undefined
      }
    }
    const belief: Belief = { tick, self: { ...self }, justTouched, recovering, restrictedPlayer, others: [] }
    // Only the observer knows their own sprint curve. Every other outfielder
    // is estimated from observed motion and the same public reference pace.
    if (self.physical?.tapered) belief.self.race = self.physical
    if (gaze) belief.gaze = direction

    function addTrack({ tick: then, seen }: Track<Runner>, key: string) {
      const age = (tick - then) / TICK_HZ
      if (age > 1.5) {
        runners.delete(key)
        ordered = undefined
        return
      }
      const copy = runners === local ? privateTrack(seen, age) : { ...seen, age }
      const track = advanceRun(copy, runTime(age, 0))
      if ((belief.self.race || self.keeper) && !track.keeper) track.race = outfieldRun
      belief.others.push(track)
    }
    if (runners === local) {
      // Private tracks keep their identity and ID until membership changes.
      ordered ??= Array.from(runners.values()).sort((a, b) => byId(a.seen, b.seen))
      for (const track of ordered) addTrack(track, track.seen.id)
    } else {
      // Supplied tracks can change between views and their keys may differ from their IDs.
      runners.forEach(addTrack)
      belief.others.sort(byId)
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
    if (heldFor !== undefined) {
      belief.heldFor = heldFor
      belief.holder = self.id
    } else if (holder && belief.ball?.age === 0 && belief.others.some(p => p.id === holder && !p.age)) {
      belief.holder = holder
    }
    memory.ball = ball
    return belief
  }
}
