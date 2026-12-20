import { choose } from '../../src/pass-model.ts'
import { decisionTicks } from '../../src/possession.ts'
import { TICK_HZ } from '../../src/types.ts'

// Group opening sightings by the time it would take the opponent to cross
// the pass line at current speed. The last band includes no crossing.
export function crossingBand(sight: number[]) {
  const across = 8 * sight[3], speed = 6 * sight[5]
  if (across === 0) return 0
  const seconds = across * speed < 0 ? -across / speed : Infinity
  return Math.min(decisionTicks.length - 1, Math.floor(seconds * TICK_HZ / decisionTicks[1]))
}

// Independent success and failure counts for two alternatives in each context.
// No opening, opponent, or label for the unplayed alternative is stored.
export class History {
  private readonly counts: Uint32Array

  constructor(contexts: number, saved?: number[]) {
    const size = 4 * contexts
    if (!Number.isSafeInteger(contexts) || contexts < 1 ||
      (saved !== undefined && (!Array.isArray(saved) || saved.length !== size ||
        saved.some(n => !Number.isInteger(n) || n < 0 || n > 0xffffffff)))) {
      throw new RangeError('Expected four unsigned counts per context')
    }
    this.counts = saved ? Uint32Array.from(saved) : new Uint32Array(size)
  }

  toJSON() {
    return Array.from(this.counts)
  }

  private offset(context: number) {
    if (!Number.isInteger(context) || context < 0 || 4 * context >= this.counts.length) {
      throw new RangeError('Unknown context')
    }
    return 4 * context
  }

  record(context: number, action: 0 | 1, success: boolean) {
    const index = this.offset(context) + 2 * action + Number(success)
    if (this.counts[index] === 0xffffffff) throw new RangeError('Counter exhausted')
    this.counts[index]++
  }

  pick(context: number) {
    const i = this.offset(context)
    // A uniform prior per alternative is neutral with no observations.
    const rate = (j: number) => (1 + this.counts[j+1]) / (2 + this.counts[j] + this.counts[j+1])
    return choose([rate(i), rate(i+2)])
  }
}
