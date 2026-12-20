import { RADIUS, type Vec } from '../../physics/types.ts'
import { field as small, type Direction, type Pitch, type Point, type Restart, type Runner, type Team } from '../model.ts'

export type Placement = Omit<Restart, 'taker' | 'waiting'>
export type Exit = {
  fraction: number
  position: Point
  kind: 'out' | 'goal'
  team: Team
  next: Placement
}

export function attacks(team: Team, home: Direction = 1): Direction {
  return team === 0 ? home : home === 1 ? -1 : 1
}

export function kickoff(team: Team): Placement {
  return { kind: 'kickoff', team, spot: { x: 0, y: 0 } }
}

export function mustReturn(restart: Restart, p: Runner, home: Direction = 1) {
  return restart.kind === 'kickoff' && p.id !== restart.taker && attacks(p.team, home) * p.x > 0
}

export function waitForHalfway(restart: Restart, players: Runner[], home: Direction = 1, circle = 0) {
  if (restart.kind !== 'kickoff') return false
  return players.some(p => mustReturn(restart, p, home) ||
    (p.team !== restart.team && p.x * p.x + p.y * p.y < circle * circle))
}

function beyond(a: number, b: number, line: number) {
  return Math.abs(b) > line + RADIUS ? (Math.sign(b) * (line + RADIUS) - a) / (b - a) : Infinity
}

// Race the two whole-ball crossings along the same short chord as boot contacts.
// A physical collision can precede this crossing and change the path.
export function firstExit(a: Vec, b: Vec, last: Team, field: Pitch = small, home: Direction = 1): Exit | undefined {
  const end = field.length / 2, side = field.width / 2
  const goalLine = beyond(a.x, b.x, end)
  const touchline = beyond(a.y, b.y, side)
  const fraction = Math.min(goalLine, touchline)
  if (fraction === Infinity) return
  const x = a.x + fraction * (b.x - a.x)
  const y = a.y + fraction * (b.y - a.y)
  const z = a.z + fraction * (b.z - a.z)
  const crossing = { fraction, position: { x, y } }
  if (touchline < goalLine) {
    // Small-sided kick-ins replace throws. A diagonal exit can be past the corner flag.
    const spot = { x: Math.max(-end, Math.min(end, x)), y: Math.sign(y) * side }
    return { ...crossing, kind: 'out', team: last, next: { kind: 'kick-in', team: last ? 0 : 1, spot } }
  }
  const attack = x * home > 0 ? 0 : 1
  const defend = attack ? 0 : 1
  if (Math.abs(y) + RADIUS <= field.goalWidth / 2 && z + 2 * RADIUS <= field.goalHeight) {
    return { ...crossing, kind: 'goal', team: attack, next: kickoff(defend) }
  }
  const next: Placement = last === defend
    ? { kind: 'corner', team: attack, spot: { x: Math.sign(x) * end, y: y < 0 ? -side : side } }
    : { kind: 'goal-kick', team: defend, spot: { x: Math.sign(x) * (end - 3), y: 0 } }
  return { ...crossing, kind: 'out', team: last, next }
}
