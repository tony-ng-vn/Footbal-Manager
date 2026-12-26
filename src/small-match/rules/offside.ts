import type { Point, Runner, Team } from '../model.ts'

type Positions<T extends Runner> = {
  players: readonly T[]
  player: Runner
  ball: Point
  direction: 1 | -1 // The touching player's attacking direction along x.
}

type Touch = Positions<Runner> & {
  deliberate: boolean
  save?: boolean
  restart?: string // Only on the touch that puts the ball back in play.
}

const exemptRestarts = ['goal-kick', 'throw-in', 'kick-in', 'corner', 'corner-kick']

export const exemptFromOffside = (restart: string) => exemptRestarts.includes(restart)

// Measure metres towards the attacking goal from halfway, using runner centres.
const currentX = (p: Runner) => p.x
export function offsideBounds<T extends Runner>({ players, player, direction, ball }: Positions<T>,
  xAt: (p: T) => number = currentX) {
  let last = -Infinity, secondLast = -Infinity
  for (const p of players) {
    if (p.team === player.team) continue
    const x = direction * xAt(p)
    if (x > last) {
      secondLast = last
      last = x
    } else if (x > secondLast) secondLast = x
  }
  const line = Math.max(0, secondLast)
  return { line, limit: Math.max(direction * ball.x, line) }
}

// IFAB Law 11, involvement by touch only. Supply positions at first contact
// with the ball, or at release for a goalkeeper's throw.
export type OffsideState = Record<Team, Set<string>>
export function createOffside(pending: OffsideState = { 0: new Set(), 1: new Set() }) {

  function reset() {
    pending[0].clear()
    pending[1].clear()
  }

  function touch(input: Touch, xAt = currentX) {
    const { player, players, direction, deliberate, save, restart } = input
    const candidates = pending[player.team]
    if (restart !== undefined) {
      reset()
      if (exemptFromOffside(restart)) return false
    } else if (candidates.has(player.id)) {
      reset()
      return true
    } else if (deliberate && !save) {
      reset()
    } else {
      // A deflection or save updates teammates but preserves opponents' positions.
      candidates.clear()
    }

    const { limit } = offsideBounds(input, xAt)
    for (const p of players) {
      if (p.team === player.team && p.id !== player.id && direction * xAt(p) > limit) candidates.add(p.id)
    }
    return false
  }

  return { reset, touch, pending }
}
