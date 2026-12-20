import { rng } from '../../../../src/random.ts'

export const settings = ['persistent', 'switching', 'independent'] as const
export const panels = ['intermediate', 'odd'] as const
export const roundsPerEpisode = 8

// This file belongs to the environment. The player receives no schedule or
// random state. Every comparison uses the same underlying response draws.
export function calendar(first: number) {
  const fast = rng(first ^ 0xaa533e01)() < .5
  const flip = 4 + Math.floor(3 * rng(first ^ 0x1853cb72)())
  const drawFamily = rng(first ^ 0x76c4a195)
  const drawDuration = rng(first ^ 0xd1e59ab3)

  function play(switched: boolean) {
    const family = drawFamily(), duration = drawDuration()
    function timings(n: 2 | 4) {
      // Each family spans eight 50 ms ticks. Select the midpoint of one
      // of n equal intervals within that family using the same quantile.
      const offset = (Math.floor(duration * n) + .5) * 8 / n
      const ticks = (p: number) => family < p ? offset : offset + 8
      return {
        persistent: ticks(fast ? .8 : .2),
        switching: ticks(fast !== switched ? .8 : .2),
        independent: ticks(.5),
      }
    }
    return { intermediate: timings(2), odd: timings(4) }
  }

  const rounds = Array.from({ length: roundsPerEpisode }, (_, i) => {
    const probe = play(i + 1 > flip), target = play(i + 1 >= flip)
    return { intermediate: { probe: probe.intermediate, target: target.intermediate },
      odd: { probe: probe.odd, target: target.odd } }
  })
  return { flip, rounds }
}
