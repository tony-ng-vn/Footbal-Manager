import { running, type Belief, type Direction } from '../model.ts'
import { exemptFromOffside, offsideLine } from '../rules/offside.ts'
import { lastSeenX } from './sight.ts'

// Use the referee's geometry with a private, incomplete set of positions.
// A lost runner may still bound the line even when a point prediction
// becomes unreliable. Neither estimate affects the official call.
export function readLine({ others, self, ball, restart }: Belief, direction: Direction) {
  if (!ball || (restart && exemptFromOffside(restart.kind))) return
  const players = others.filter(p => p.team !== self.team)
  const recent = players.filter(p => p.age <= .6)
  if (recent.length < 2) return
  const line = offsideLine({ players: recent, player: self, direction, ball })
  if (players.length === recent.length) return line

  // Allow a full sprint towards halfway (m/s times seconds unseen) from
  // each last sighting. Losing sight of the deepest opponent alone cannot
  // bring the whole defence level with the next two in a single tick.
  const earliest = players.map(p => p.age ?
    { ...p, x: lastSeenX(p) - direction * running.speed * p.age } : p)
  return Math.max(line, offsideLine({ players: earliest, player: self, direction, ball }))
}
