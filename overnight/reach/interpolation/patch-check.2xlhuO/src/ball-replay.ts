import { DT } from './physics/types.ts'
import type { Shot } from './physics/shot.ts'

/** Playback never re-integrates a recorded shot. Time between samples is
 * only for drawing, and step/seek always land on a whole tick. */
export class BallReplay {
  readonly shot: Shot
  readonly last: number
  #cursor = 0
  #paused = true

  constructor(shot: Shot) {
    this.shot = shot
    this.last = shot.frames.length - 1
  }

  get paused() { return this.#paused }
  get cursor() { return this.#cursor }
  get tick() { return Math.floor(this.#cursor) }
  get frame() { return this.shot.frames[this.tick] }

  pause() { this.#paused = true }

  play() {
    if (!this.last) return
    if (this.#cursor === this.last) this.#cursor = 0
    this.#paused = false
  }

  seek(tick: number) {
    if (!Number.isSafeInteger(tick)) throw new RangeError('Expected a whole tick')
    this.pause()
    this.#cursor = Math.max(0, Math.min(this.last, tick))
  }

  advance(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Expected nonnegative seconds')
    if (this.paused) return
    const next = this.#cursor + seconds / DT
    const nearest = Math.round(next)
    this.#cursor = Math.min(this.last, Math.abs(nearest - next) < 1e-9 ? nearest : next)
    if (this.#cursor === this.last) this.pause()
  }
}
