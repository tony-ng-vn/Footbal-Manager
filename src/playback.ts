import { TICK_HZ, type Frame, type Scenario } from './types.ts'

type Sample = (scenario: Scenario, tick: number, seed: number) => Frame

export class Playback {
  readonly #sample: Sample
  #scenario: Scenario
  #seed: number
  #tick = 0
  #fraction = 0
  #paused = false
  #end = Infinity
  #speed = 1

  constructor(scenario: Scenario, seed: number, sample: Sample) {
    this.#scenario = scenario
    this.#seed = seed
    this.#sample = sample
  }

  get scenario() { return this.#scenario }
  get seed() { return this.#seed }
  get tick() { return this.#tick }
  get paused() { return this.#paused }
  get speed() { return this.#speed }

  setPaused(paused: boolean) { this.#paused = paused }

  setSpeed(speed: number) {
    if (!(speed >= 0.25 && speed <= 8)) throw new RangeError('Speed must be between 0.25 and 8')
    this.#speed = speed
  }

  advance(elapsedMs: number) {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new RangeError('Expected nonnegative milliseconds')
    if (this.#paused) return
    // Carry sub-tick time, allowing for rounding at e.g. 60 frames per second.
    const ticks = this.#fraction + elapsedMs * this.#speed * TICK_HZ / 1000
    const whole = Math.floor(ticks + 1e-10)
    this.#tick += whole
    this.#fraction = Math.max(0, ticks - whole)
    if (this.#tick >= this.#end) {
      this.#tick = this.#end
      this.#fraction = 0
      this.#paused = true
    }
  }

  step(ticks = 1) {
    if (!Number.isSafeInteger(ticks) || ticks < 0) throw new RangeError('Expected whole nonnegative ticks')
    this.#paused = true
    this.#tick = Math.min(this.#end, this.#tick + ticks)
    this.#fraction = 0
  }

  restart(scenario: Scenario, seed: number, end = Infinity) {
    this.#end = end
    this.#scenario = scenario
    this.#seed = seed
    this.#tick = this.#fraction = 0
  }

  snapshot(): Frame {
    return structuredClone(this.#sample(this.#scenario, this.#tick, this.#seed))
  }

  // Interpolation writes to the copy. A custom copier must detach the entire sample.
  interpolated(at?: number, copy: (frame: Frame) => Frame = structuredClone): Frame {
    const tick = at === undefined ? this.#tick : Math.floor(at)
    const frame = copy(this.#sample(this.#scenario, tick, this.#seed))
    const t = at === undefined ? this.#fraction : at - tick
    if (!t) return frame
    frame.tick += t
    const next = this.#sample(this.#scenario, tick + 1, this.#seed)
    const byId = new Map(next.players.map(p => [p.id, p]))
    const mix = (a: number, b: number) => a + (b - a) * t
    for (const p of frame.players) {
      const q = byId.get(p.id)
      if (!q) continue
      p.x = mix(p.x, q.x)
      p.y = mix(p.y, q.y)
      if (p.speed !== undefined && q.speed !== undefined) p.speed = mix(p.speed, q.speed)
      const delta = q.facing - p.facing
      p.facing += Math.atan2(Math.sin(delta), Math.cos(delta)) * t
    }
    for (const axis of ['x', 'y', 'z'] as const) {
      frame.ball[axis] = mix(frame.ball[axis], next.ball[axis])
    }
    return frame
  }
}
