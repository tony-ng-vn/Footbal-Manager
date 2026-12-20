import { belief } from '../opponent-history/belief.ts'

export type Signal = boolean | null

// This observer can see the four previous signals and the original calibration.
// It cannot see which kind of opponent generated them.
export function estimate(history: Signal[], calibration: [number, number]) {
  const recent = history.slice(-4)
  const before = belief(recent, calibration)
  const [fast, other] = calibration
  function evidence(rate: number) {
    const positive = rate * fast + (1 - rate) * other
    let weight = 1
    for (const bit of recent) {
      if (bit !== null) weight *= bit ? positive : 1 - positive
    }
    return weight
  }
  // The two biased opponents together start with the same weight as
  // independent reactions. Within that pair Before already gives the mean.
  const biased = (evidence(.2) + evidence(.8)) / 2
  const weight = biased / (biased + evidence(.5))
  return { mixed: .5 + weight * (before - .5), half: (.5 + before) / 2 }
}
