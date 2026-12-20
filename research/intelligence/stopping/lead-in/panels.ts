import { defenseFor } from '../../../../src/stopping.ts'
import { intermediateFor } from '../comparison.ts'

// Use the same quantile of the defender stream in each separate comparison.
export const responses = {
  intermediate: intermediateFor,
  odd: (seed: number) => defenseFor(seed, [1, 3, 5, 7, 9, 11, 13, 15]),
  familiar: (seed: number) => defenseFor(seed),
}
