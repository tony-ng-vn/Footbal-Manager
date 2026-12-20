import { rng } from '../random.ts'
import { atan2 } from '../small-match/angles.ts'
import { attacks } from '../small-match/rules/boundary.ts'
import type { Direction, Period, MarkedPitch, Runner, Team } from '../small-match/model.ts'

export type Ground = MarkedPitch
// Goal width plus 16.5 m on each side. These marks also drive the viewer.
export const regulation: Ground = Object.freeze({
  length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44, circle: 9.15,
  boxDepth: 16.5, boxWidth: 40.32, corner: 1, touchlineDistance: 2,
  goalArea: 5.5, goalAreaWidth: 18.32
})
type Slot = { number: number, home: [number, number], duty: string }
export type Squad = { roles: Slot[], starter: number }

// Role coordinates use the attacking player's axes, as fractions of the half-pitch.
// Vary only the initial positioning and orientation. The whistle starts live play.
export function formation(seed: number, pitch: Ground, teams: [Squad, Squad], homeDirection: Direction,
  opening: Team, startTick = 0, score: [number, number] = [0, 0]): Period {
  const random = rng(seed ^ startTick)
  const players: Runner[] = []
  for (const team of [0, 1] as const) {
    const sign = attacks(team, homeDirection)
    const { roles, starter } = teams[team]
    if (new Set(roles.map(r => r.number)).size !== roles.length || !roles.some(r => r.number === starter))
      throw new Error('Each team needs distinct shirt numbers and a starting player.')
    for (const { number, home, duty } of roles) {
      const taker = team === opening && number === starter
      // A step of variation within the legal half. Clear the circle when defending.
      let x = Math.min(-.5, home[0] * pitch.length / 2 + random() - .5)
      let y = home[1] * pitch.width / 2 + random() - .5
      if (taker) { x = -1.4; y = 0 }
      else if (team !== opening && Math.hypot(x, y) < pitch.circle + .35)
        x = -Math.sqrt((pitch.circle + .35) ** 2 - y*y)
      if (Math.abs(x) > pitch.length / 2 || Math.abs(y) > pitch.width / 2)
        throw new RangeError('Opening position outside the pitch.')
      players.push({ id: (team ? 'away-' : 'home-') + number, team, number, keeper: duty === 'keeper',
        x: sign * x, y: sign * y, vx: 0, vy: 0, facing: atan2(-sign*y, -sign*x) + (random() - .5) * .4 })
    }
  }
  return { pitch, circle: pitch.circle, homeDirection, opening, players, startTick, score: [...score] }
}
