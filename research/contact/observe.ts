import { DT, RADIUS, type Ball } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { timeline } from '../../src/match-view/timeline.ts'
import { cos, sin } from '../../src/small-match/angles.ts'
import { clearPosts, recover } from '../../src/small-match/ankle.ts'
import { simulate, type MatchState } from '../../src/small-match/engine.ts'
import type { Boot, MatchOptions, Motor, Point, Replay } from '../../src/small-match/model.ts'
import { advance } from '../../src/small-match/turf.ts'
import { rolling } from './drills.ts'

export const hz = 1/DT
export const distance = (a: Point, b: Point) => Math.hypot(b.x-a.x, b.y-a.y)
const delta = (a: Point, b: Point, time: number) => ({ x: (b.x-a.x)/time, y: (b.y-a.y)/time })
const normal = (from: Point, to: Point) => delta(from, to, distance(from,to))
const difference = (x: number, y: number) => Math.atan2(Math.sin(x-y), Math.cos(x-y))

export function sample(replay: Replay) {
  const view = timeline(replay)
  return (seconds: number) => {
    const tick = Math.max(0, Math.min(view.end, seconds*TICK_HZ))
    view.seek(Math.floor(tick))
    view.clock.setPaused(false)
    view.advance(1000*(tick-Math.floor(tick))/TICK_HZ)
    return view.pose()
  }
}

type Interval = { start: Boot[], end: Boot[], facing: number[], ball: Ball }

// Read both ends of the moving boot BEFORE the endpoint yields to the ball.
// Replay the two geometry restrictions on copies. No writes to motor state.
// Only used by this instrument, never by a decision or a measured timing run.
export function observe({ options, from }: { options: MatchOptions, from?: MatchState }) {
  const steps: Interval[] = []
  let current: MatchState, start: Boot[], incident: Ball
  const measured: Motor = () => {
    const move = options.motor()
    return (players, intents, ...pitch) => {
      const feet = move(players, intents, ...pitch)
      const end = feet.slice()
      // Recovery scales the displacement objects themselves, not just the map.
      const ankles = current.ankles.size ? structuredClone(current.ankles) : new Map()
      if (ankles.size) recover(ankles, end, incident, start)
      clearPosts(ankles, end, start, players, ...pitch)
      steps.push({ start, end, ball: incident, facing: players.map(p => p.facing) })
      // The solver may replace entries on the returned array at the end of
      // this step. Its final form is the actual start of the next sweep.
      start = feet
      return feet
    }
  }
  const replay = simulate({ ...options, motor: measured }, {
    from,
    before(s) {
      current = s
      start = s.boots
      incident = s.pending ? rolling(s.pending.spot.x, s.pending.spot.y) : s.ball
    },
    inspect(_, ball) { incident = ball },
  })
  const at = sample(replay)
  const impacts = []
  let first = -Infinity
  for (const [index, e] of replay.events.entries()) {
    if (e.kind !== 'strike' && e.kind !== 'touch') continue
    const pose = at(e.time)
    const i = pose.players.findIndex(p => p.id === e.player)
    const boot = pose.boots[i]
    const t = e.time * hz
    const k = Math.floor(t + 1e-9)
    const base = { index, time: e.time, kind: e.kind, player: e.player!, ballXY: distance(pose.ball,e.position) }
    // A hit after a rebound can use an internally recoiling boot path. An
    // exact grid instant can belong to either side of a step boundary.
    // Do not guess the missing data for either case.
    if (first < k-1e-9) first = t
    const rebound = first < t - 1e-9 ||
      replay.frameHits?.some(h => h.time*hz >= k && h.time < e.time)
    if (rebound || t-k < 1e-9) {
      impacts.push({ ...base, unavailable: rebound ? 'rebound' : 'step edge' })
      continue
    }
    const { start, end, facing, ball } = steps[k]
    const a = start[i], b = end[i], u = t-k
    const centre = { x: a.x + (b.x-a.x)*u, y: a.y + (b.y-a.y)*u }
    const n = normal(centre, e.position)
    const incident = structuredClone(ball)
    advance(incident, { surface:'dry', wind:{ x:0, y:0, z:0 } }, u*DT)
    if (distance(incident.position, e.position) > 1e-7) throw new Error('Inconsistent incident path at ' + e.time)
    const z = incident.position.z + RADIUS
    const contact = { x: e.position.x - n.x*RADIUS, y: e.position.y - n.y*RADIUS, z }
    const foot = e.kind === 'strike' ? { x: b.swing*cos(facing[i]), y: b.swing*sin(facing[i]) } : delta(a,b,DT)
    const frame = Math.floor(e.time*TICK_HZ)
    const lower = replay.frames[frame].boots[i], upper = replay.frames[frame+1].boots[i]
    const velocity = e.kind === 'strike'
      ? { x: boot.swing*cos(pose.players[i].facing), y: boot.swing*sin(pose.players[i].facing) }
      : delta(lower,upper,1/TICK_HZ)
    const estimate = normal(boot,e.position)
    // A measured normal points from boot into ball. The strike velocity is
    // the one used by the impulse, distinct from the speed of the contact disc.
    impacts.push({ ...base, contact, normal:n, foot, plant:b.plant, phase:b.phase,
      error: {
        centre: distance(centre,boot), height: Math.abs(pose.ball.z + RADIUS - z),
        point: RADIUS*distance(n,estimate), velocity: distance(foot, velocity),
        phase: Math.abs(difference(boot.phase,b.phase)), plant: b.plant !== boot.plant,
        follow: distance(foot,delta(a,b,DT)),
      } })
  }
  return { replay, impacts }
}
