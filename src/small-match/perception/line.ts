import { running, type Belief, type Direction } from '../model.ts'
import { exemptFromOffside, offsideBounds } from '../rules/offside.ts'
import { lastSeenX } from './sight.ts'

// Use the referee's geometry with a private, incomplete set of positions.
// A lost runner may still bound the line even when a point prediction
// becomes unreliable. Neither estimate affects the official call.
export function readLine({ others, self, ball, restart }: Belief, direction: Direction) {
  if (!ball || (restart && exemptFromOffside(restart.kind))) return
  const players = others.filter(p => p.team !== self.team)
  const recent = players.filter(p => p.age <= .6)
  if (recent.length < 2) return
  const line = offsideBounds({ players: recent, player: self, direction, ball }).limit
  if (players.length === recent.length) return line

  // Allow a full sprint towards halfway (m/s times seconds unseen) from
  // each last sighting. Losing sight of the deepest opponent alone cannot
  // bring the whole defence level with the next two in a single tick.
  const earliest = offsideBounds({ players, player: self, direction, ball },
    p => p.age ? lastSeenX(p) - direction * running.speed * p.age : p.x)
  return Math.max(line, earliest.limit)
}
