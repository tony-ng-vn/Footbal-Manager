import type { Belief, Direction } from '../model.ts'
import { exemptFromOffside, offsideLine } from '../rules/offside.ts'

// Reuse the referee's geometry with a private, incomplete set of positions.
// Older tracks are too uncertain to locate the second-last opponent. A
// missing or mistaken estimate never changes the official call at contact.
export function readLine({ others, self, ball, restart }: Belief, direction: Direction) {
  if (!ball || (restart && exemptFromOffside(restart.kind))) return
  const players = others.filter(p => p.team !== self.team && p.age <= .6)
  if (players.length < 2) return
  return offsideLine({ players, player: self, direction, ball })
}
