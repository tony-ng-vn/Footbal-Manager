import { running, type Belief, type Direction } from '../model.ts'
import { exemptFromOffside, offsideBounds } from '../rules/offside.ts'
import { lastSeenX } from './sight.ts'

// Apply the referee geometry to private sightings only.
export function readLine({ others, self, ball, restart }: Belief, direction: Direction) {
  if (!ball || (restart && exemptFromOffside(restart.kind))) return
  const players = others.filter(p => p.team !== self.team)
  const recent = players.filter(p => p.age <= .6)
  if (recent.length < 2) return
  const line = offsideBounds({ players: recent, player: self, direction, ball }).limit
  if (players.length === recent.length) return line

  // Bound a lost defender by a full sprint towards halfway from the last sighting.
  const earliest = offsideBounds({ players, player: self, direction, ball },
    p => p.age ? lastSeenX(p) - direction * (p.race ?? running).speed * p.age : p.x)
  return Math.max(line, earliest.limit)
}
