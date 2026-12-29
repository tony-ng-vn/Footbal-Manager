import { isDeepStrictEqual } from 'node:util'
import type { Played, PlayOptions } from './arena.ts'
import type { TeamSpec } from './spec.ts'

type Side = 0 | 1
type ReadOnly<T> = { readonly [K in keyof T]: ReadOnly<T[K]> }
type View = ReadOnly<Omit<Played, 'ms'>>

// The only change between views is the order of the teams. Read both sides
// even when swapping identical built-ins leaves the recording unchanged.
// Return the number of simulations for the separate manual budget.
export async function reportSides(team: TeamSpec, opponent: TeamSpec, openings: readonly number[],
  options: PlayOptions, play: (seed: number, side: Side, options: Readonly<PlayOptions>) => Played | Promise<Played>,
  read: (game: View, side: Side) => void) {
  const mirror = !team.modules?.length && !opponent.modules?.length && isDeepStrictEqual(team, opponent)
    && Object.keys(options).every(key => ['seconds', 'frames', 'events', 'audit'].includes(key))
  let simulated = 0
  for (const seed of openings) {
    let shared: Played | undefined
    for (const side of [0, 1] as const) {
      const result: Played | Promise<Played> = shared ?? play(seed, side, options)
      const game: Played = result instanceof Promise ? await result : result
      if (!shared) simulated++
      read(game, side)
      if (mirror) shared = game
    }
  }
  return simulated
}
