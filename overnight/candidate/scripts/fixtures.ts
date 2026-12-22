import { reference } from '../../../src/eleven/match.ts'

// Input definitions only. The game and the selectors never choose a rule by seed.
export const cases = [
  { seed: 2201, seconds: 20, variation: 'reference' },
  { seed: 83167, seconds: 50, variation: 'reference' },
  { seed: 2202, seconds: 20, variation: 'reverse' },
  { seed: 9869000, seconds: 20, variation: 'swap plans' },
] as const

export function fixtureAt(index: number) {
  const row = cases[index]
  if (!row) throw new RangeError('Unknown opening')
  const config = reference(row.seed)
  if (row.variation === 'reverse') config.homeDirection = -1
  if (row.variation === 'swap plans') {
    const [a, b] = config.teams
    ;[a.plan, b.plan] = [b.plan, a.plan]
  }
  return config
}
