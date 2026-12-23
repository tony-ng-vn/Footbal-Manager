import { RADIUS, type Vec } from '../../physics/types.ts'
import { field as small, type Direction, type MarkedPitch, type Pitch, type Point, type Restart, type Runner, type Team } from '../model.ts'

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

// The referee and the defending player use the same exclusion geometry.
// The player leaves a braking margin. The whistle checks the painted line.
// We wait for clearance rather than modelling quick-restart exceptions.
export function retreat(r: Restart, p: Point, pitch: MarkedPitch, home: Direction, margin: number): Point | undefined {
  if (r.kind === 'kickoff') return
  const sign = attacks(r.team, home), end = pitch.length / 2, side = pitch.width / 2
  const inBox = (q: Point) => end + sign * q.x <= pitch.boxDepth && Math.abs(q.y) <= pitch.boxWidth / 2
  const box = r.kind === 'goal-kick' || (r.kind === 'indirect' && inBox(r.spot))
  // Corners here are placed at the flag. The distance starts at the arc.
  const range = r.kind === 'corner' ? pitch.circle + pitch.corner
    : r.kind === 'kick-in' ? pitch.touchlineDistance : r.kind === 'indirect' ? pitch.circle : 0
  const dx = p.x - r.spot.x, dy = p.y - r.spot.y
  const d = Math.hypot(dx, dy)
  // An indirect kick may be defended on the goal line between the posts.
  if (r.kind === 'indirect' && Math.abs(p.y) < pitch.goalWidth / 2 &&
      Math.abs(sign * p.x - end) < 1e-6) return
  if (box && end + sign * p.x <= pitch.boxDepth + margin && Math.abs(p.y) <= pitch.boxWidth / 2 + margin) {
    const forward = Math.max(pitch.boxDepth - end, sign * r.spot.x + range)
    return { x: sign * (forward + margin), y: p.y }
  }
  if (!range || d >= range + margin) return
  const scale = (range + margin) / (d || 1)
  const target = { x: r.spot.x + scale * dx, y: r.spot.y + scale * dy }
  if (d && Math.abs(target.x) < end && Math.abs(target.y) < side && (!box || !inBox(target))) return target
  // At the boundary or exactly on the spot, make room towards midfield.
  const centre = (range + margin) / (Math.hypot(r.spot.x, r.spot.y) || 1)
  return r.spot.x || r.spot.y
    ? { x: r.spot.x * (1 - centre), y: r.spot.y * (1 - centre) }
    : { x: sign * (range + margin), y: 0 }
}

export function waitForRestart(r: Restart, players: Runner[], home: Direction = 1, circle = 0,
  pitch?: Pitch | MarkedPitch) {
  if (r.kind === 'kickoff') return waitForHalfway(r, players, home, circle)
  if (!pitch || !('boxDepth' in pitch)) return false
  return players.some(p => p.team !== r.team && retreat(r, p, pitch, home, 0))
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
  return endLine(crossing, last, field, attack)
}

// Goal kicks and defending free kicks inside the goal area allow a choice
// of spot (Laws 16 and 13). Leave three metres for a run-up clear of the
// posts, or use the front of the goal area on a shorter marked pitch.
function defensiveSpot(x: number, pitch: Pitch | MarkedPitch): Point {
  const depth = 'goalArea' in pitch ? Math.min(3, pitch.goalArea) : 3
  return { x: Math.sign(x) * (pitch.length / 2 - depth), y: 0 }
}

function endLine(crossing: Pick<Exit, 'fraction' | 'position'>, last: Team, field: Pitch, attack: Team): Exit {
  const { x, y } = crossing.position
  const end = field.length / 2, side = field.width / 2
  const defend = attack ? 0 : 1
  const next: Placement = last === defend
    ? { kind: 'corner', team: attack, spot: { x: Math.sign(x) * end, y: y < 0 ? -side : side } }
    : { kind: 'goal-kick', team: defend, spot: defensiveSpot(x, field) }
  return { fraction: crossing.fraction, position: crossing.position, kind: 'out', team: last, next }
}

// A kick-in stands in for the throw. No direct restart can score an own goal.
export function directExit(exit: Exit, kind: Restart['kind'], last: Team, field: Pitch) {
  if (exit.kind === 'goal' && (kind === 'indirect' || kind === 'kick-in' || last !== exit.team))
    return endLine(exit, last, field, exit.team)
  return exit
}

export function indirect(team: Team, position: Point, pitch: Pitch | MarkedPitch, home: Direction): Placement {
  const spot = { ...position }
  if ('goalArea' in pitch && Math.abs(spot.y) <= pitch.goalAreaWidth / 2) {
    const direction = attacks(team, home)
    const line = pitch.length / 2 - pitch.goalArea
    if (direction * spot.x <= -line) return { kind: 'indirect', team, spot: defensiveSpot(spot.x, pitch) }
    if (direction * spot.x > line) spot.x = line * direction
  }
  return { kind: 'indirect', team, spot }
}
