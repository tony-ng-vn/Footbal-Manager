import { rng } from '../../../src/random.ts'

// Same independent stream as defenseFor, midway between the practiced durations.
export function intermediateFor(seed: number) {
  return [2, 6, 10, 14][Math.floor(rng(seed ^ 0xbf486821)() * 4)]
}
