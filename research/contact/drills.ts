// Command programs for measurement. They may ask for a pass. Only the shared
// motor and moving ball decide if, when and how the request makes contact.
import { OFFSET } from '../../src/possession.ts'
import { RADIUS, type Ball } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { cos, sin } from '../../src/small-match/angles.ts'
import type { MatchState } from '../../src/small-match/engine.ts'
import { contactDistance, type Brain, type Intent, type MatchOptions, type Point, type Runner, type Team } from '../../src/small-match/model.ts'
import { motor } from '../../src/small-match/movement.ts'

type Command = (player: Runner, seconds: number) => Intent
export type Drill = { players: Runner[], ball: Ball, seconds: number, command: Command }

export function runner(x: number, y: number, facing = 0, speed = 0, team: Team = 0, number = 8): Runner {
  return { id: (team ? 'away-' : 'home-') + number, number, team, keeper: false, x, y, facing, speed,
    vx: speed*cos(facing), vy: speed*sin(facing) }
}

export function rolling(x: number, y: number, vx = 0, vy = 0): Ball {
  return { position: { x, y, z: 0 }, velocity: { x: vx, y: vy, z: 0 },
    spin: { x: -vy/RADIUS, y: vx/RADIUS, z: 0 } }
}

export function request(target: Point, facing: number, swing = 0, action: Intent['action'] = 'chase'): Intent {
  return { target: { x: target.x, y: target.y }, facing, swing, action: swing ? 'pass' : action, reason: 'Measured drill' }
}

export function drill({ players, ball, seconds, command }: Drill, seed = 42) {
  const brain: Brain = () => ({ self, tick }) => command(self, tick / TICK_HZ)
  const options: MatchOptions = { seed, seconds, brains: [brain, brain], motor }
  const first = players[0]
  const from: MatchState = {
    seed, tick: 0, players: structuredClone(players), ball: structuredClone(ball),
    spent: new Set(), ankles: new Map(), score: [0, 0], eventCount: 0,
    // A live continuation needs a team for boundary awards and an ID for the
    // proximity diagnostic. The pre-window touch is never scored or observed.
    last: { time: -1, kind: 'touch', team: first.team, player: first.id, position: { x: ball.position.x, y: ball.position.y } },
    boots: players.map(p => ({ x: p.x + OFFSET*cos(p.facing), y: p.y + OFFSET*sin(p.facing),
      phase: 0, swing: 0, plant: -1 })),
  }
  return { options, from }
}

// Identical run and wind-up for each ball offset, including the misses.
export function approach(offset = 0, reversal?: number): Drill {
  const players = [runner(-10, -2)]
  if (reversal !== undefined) players.push(runner(3.5, 1.8, Math.PI, 0, 1, 4))
  return {
    players, seconds: 3.8, ball: rolling(0, offset),
    command(p,t) {
      if (p.team && reversal !== undefined) {
        return request({ x: 3.5, y: t < 1.2 ? -2 : t < reversal ? 2 : -2 }, Math.PI, 0, 'cover')
      }
      if (t < .8) return request({ x: p.x+.75, y: -2 }, 0)
      if (t < 1.4) return request({ x: 0, y: -2 }, 0)
      if (t < 2.8) return request({ x: -.50, y: 0 }, t < 2 ? .55 : 0, t >= 2.1 && t < 2.75 ? 7 : 0)
      return request({ x: 2, y: -3 }, -.9)
    },
  }
}

export function receive(speed = 0, turn = 0, offset = 0): Drill {
  return {
    players: [runner(0, 0, 0, speed)], seconds: 1.15, ball: rolling(4, offset, -6),
    command(p,t) {
      return request(speed ? { x: 10, y: 0 } : p, t >= .55 ? turn : 0, 0, 'receive')
    },
  }
}

export function oblique(radians: number): Drill {
  return {
    players: [runner(-.5 - 2*cos(radians), -2*sin(radians), radians, 2)],
    seconds: 1.75, ball: rolling(0, 0),
    command: (_, t) => request({ x: -.5, y: 0 }, t < .3 ? radians : 0, t >= .4 && t < 1.2 ? 7 : 0),
  }
}

export function pressure(opposed: boolean, cut: number, moving: Team = 0, speed = 0, offset = 0): Drill {
  const players = [runner(-1.5,0,0,moving===0 ? speed : 0)]
  if (opposed) players.push(runner(1.5,0,Math.PI,moving===1 ? speed : 0,1,4))
  return { players,ball:rolling(0,offset),seconds:1.6,
    command(p,t) {
      return t<cut ? request({ x:p.team ? -6 : 6,y:0 },p.facing,0,'press') :
        request(p,p.facing,0,'hold')
    } }
}

// Symmetric starts let us exchange roster order with the same commands.
export function contest(offset = 0): Drill {
  return {
    players: [runner(-1.3, 0, 0, 3), runner(1.3, 0, Math.PI, 3, 1, 4)],
    seconds: .8, ball: rolling(0, offset),
    command: (p,t) => request({ x: (t < .4 ? -.47 : -1.5) * (p.team ? -1 : 1), y: 0 }, p.facing, 0, 'press'),
  }
}

// Approach from equally spaced headings. Drift is shared with the ball.
// Gaps and offsets are metres, angles radians, speeds m/s and sidespin rad/s.
export function converge({ count, pace, drift, angle, gap, shift, spin, sidespin = 0, seconds = .25 }: {
  count: number, pace: number, drift: number, angle: number, gap: number,
  shift: number, spin: boolean, sidespin?: number, seconds?: number
}): Drill {
  const reach = contactDistance + OFFSET + gap
  const players = Array.from({ length: count }, (_, i) => {
    const a = angle + 2*Math.PI*i/count
    const p = runner(-cos(a)*reach, -sin(a)*reach, a, pace, i%2 ? 1 : 0, 4+i)
    p.vx += drift
    p.speed = Math.hypot(p.vx, p.vy)
    return p
  })
  const ball = rolling(-sin(angle)*shift, cos(angle)*shift, drift)
  if (!spin) ball.spin.y = 0
  ball.spin.z = sidespin
  return { players, ball, seconds,
    command: p => request({ x: p.x+p.vx*.25, y: p.y+p.vy*.25 }, p.facing, 0, 'receive') }
}

// Keep the central interaction fixed while the other players train away
// from the ball. No spectator, position, kit or index stands in for a foot.
export function withRunners(d: Drill, count: number): Drill {
  const players = d.players.slice()
  const selected = new Set(players.map(p => p.id))
  for (let i = 0; players.length < count; i++) {
    const team = (i % 2) as Team
    const n = 1 + Math.floor(i/2)
    if (n > 11) throw new Error('No free shirt number')
    const p = runner((team ? -1 : 1)*(2.5 + ((n-1)%6)*2.2), n <= 6 ? -8 : 8,
      team ? Math.PI : 0, 0, team, n)
    if (!selected.has(p.id)) players.push(p)
  }
  const starts = new Map(players.map(p => [p.id,p]))
  return { ...d, players, command(p,t) {
    if (selected.has(p.id)) return d.command(p,t)
    const start = starts.get(p.id)!
    return request({ x: start.x, y: start.y+(start.y>0 ? -1 : 1)*(Math.sin(t*3 + p.number)+1) }, p.facing, 0, 'cover')
  } }
}
