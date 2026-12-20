import { rng } from '../../src/random.ts'
import type { Look, Mind } from './perception.ts'

export type Attention = {
  decide: (mind: Mind, decision: number) => Look,
  complete?: boolean,
}
export const track: Attention = { decide: () => 0 }
export const full: Attention = { ...track, complete: true }
export const fixed: Attention = { decide: (_, i) => i === 0 ? 1 : 0 }
export function random(seed: number): Attention {
  const draw = rng(seed)
  return { decide: () => Math.floor(draw() * 3) - 1 as Look }
}

// Used for controls only. These commands never supply data to the learner.
export function twoLooks(second: number, skipIfKnown = false): Attention {
  return { decide: (mind, i) => {
    if (i === second && !(skipIfKnown && mind.defender)) return -1
    return fixed.decide(mind, i)
  } }
}
