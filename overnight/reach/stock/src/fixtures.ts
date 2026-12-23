import { rng } from './random.ts'
import { TICK_HZ, type Frame, type Player, type Scenario } from './types.ts'

export const LOOP_TICKS = 24 * TICK_HZ

export const scenarios: Scenario[] = [
  { id: 'full', name: '11v11', viewWidth: 118, description: 'Two full teams in mirrored 4-3-3 shapes.' },
  { id: 'duel', name: '1v1', viewWidth: 30, description: 'A close view of two moving players.' },
  { id: 'cover', name: '2v2', viewWidth: 42, description: 'A winger, a supporting runner and two staggered defenders.' },
  { id: 'small', name: '5v5', viewWidth: 68, description: 'Two compact diamonds with goalkeepers.' },
]

// Signed shirt numbers identify the ball's waypoints. Negative numbers are away.
type Anchor = [shirt: number, x: number, y: number]
const layouts: Record<string, { home: Anchor[], away?: Anchor[], route: number[] }> = {
  full: {
    home: [
      [1,-46,0], [3,-17,-23], [4,-23,-8], [5,-22,8], [2,-16,24],
      [6,-12,0], [8,-5,-11], [10,-3,12], [11,7,-22], [9,4,1], [7,6,22],
    ],
    route: [8,3,4,6,10,7,-3,-4,-6,-10,-7,11],
  },
  duel: { home: [[9,-4,0]], route: [9,-9,9,-9,9,-9] },
  cover: {
    home: [[7,-6,6],[8,-11,-6]], away: [[3,1,5],[4,9,-2]],
    route: [8,7,8,7,-3,-4,-3,7],
  },
  small: {
    home: [[1,-26,0],[4,-15,0],[7,-6,13],[11,-6,-13],[9,6,0]],
    route: [4,7,9,-11,-4,-1,-4,-7,-9,11,4,1],
  },
}

// Random access to a 24-second animation. No possession, decisions or match rules.
export function sample(scenario: Scenario, tick: number, seed: number): Frame {
  const layout = layouts[scenario.id]
  if (!layout) throw new Error(`Unknown scenario: ${scenario.id}`)
  const { home, away, route } = layout
  const random = rng(seed)
  const period = LOOP_TICKS
  const phase = ((tick % period) + period) % period / period
  const turn = Math.PI * 2
  const t = phase * turn + random() * turn
  const players: Player[] = []
  const targets = new Map<number, Player>()
  for (const team of [0, 1] as const) {
    const side = team === 0 ? 1 : -1
    const mirror = team === 1 && !away ? -1 : 1
    for (const [number, x, y] of team === 1 && away ? away : home) {
      const stride = t * 2 + random() * turn
      const scale = number === 1 ? 0.45 : 1
      const player = {
        id: `${team ? 'away' : 'home'}-${number}`, number, team, keeper: number === 1,
        x: mirror * x + scale * (2 * Math.sin(t) + 1.5 * Math.cos(stride)),
        y: mirror * y + scale * (2 * Math.cos(t) + 1.3 * Math.sin(stride + t)),
        facing: team * Math.PI - side * mirror * y / 40 + 0.35 * Math.sin(stride),
      }
      players.push(player)
      targets.set(side * number, player)
    }
  }

  const segment = phase * route.length
  const i = Math.floor(segment)
  const a = targets.get(route[i]!)!
  const b = targets.get(route[(i + 1) % route.length]!)!
  const u = segment - i
  const blend = u * u * (3 - 2 * u)
  const nearFoot = (p: Player) => p.x + 0.85 * Math.cos(p.facing)
  return { tick, players, ball: {
    x: nearFoot(a) + (nearFoot(b) - nearFoot(a)) * blend,
    y: a.y + (b.y - a.y) * blend,
    z: 4 * u * (1 - u) * (i % 3 === 1 ? 0.65 : 0.08),
  } }
}
