// Read a recorded match at any time between its 20 Hz observations.
// Presentation only: the recording stays authoritative, nothing is re-simulated.
import { ballPath } from '../../../../src/match-view/ball-path.ts'
import { clamp } from './theme.js'

const ballKinds = new Set(['touch', 'strike', 'out', 'goal'])
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a))

export function prepare(r) {
  const hz = r.meta.hz, first = r.frames[0].tick, n = r.frames.length
  const path = ballPath(r.events, r.frameHits, hz, first, r.frames)
  const halves = new Set()
  r.frames.forEach((f, i) => {
    if (f.halfEnd) { halves.add(i); path.cuts.add(i) }
  })
  // A pass or shot runs from its strike to the next contact by anyone else,
  // the next whistle, or the goal line. The outcome is read, never assumed.
  const plays = []
  r.events.forEach((e, i) => {
    if (e.kind !== 'strike' || (e.action !== 'pass' && e.action !== 'shoot')) return
    let end
    for (let j = i + 1; j < r.events.length; j++) {
      const f = r.events[j]
      if (f.time - e.time > 6) break
      if (f.kind === 'restart') break
      if (f.player === e.player && f.kind !== 'goal' && f.time - e.time < .2) continue
      if (ballKinds.has(f.kind) || f.kind === 'control') { end = f; break }
    }
    plays.push({
      kind: e.action, team: e.team, player: e.player, speed: e.speed, t0: e.time, from: e.position,
      t1: end?.time ?? e.time + 1.5, to: end?.position,
      outcome: !end ? 'open' : end.kind === 'goal' ? 'goal' : end.kind === 'out' ? 'out' : end.team === e.team ? 'kept' : 'lost',
    })
  })
  const goals = r.events.filter(e => e.kind === 'goal')
  return { ...r, hz, first, n, t0: first / hz, t1: (first + n - 1) / hz, path, halves, plays, goals }
}

function interval(rp, t) {
  const tick = clamp(t * rp.hz - rp.first, 0, rp.n - 1)
  const f = Math.abs(tick - Math.round(tick)) < 1e-9 ? Math.round(tick) : tick
  const i = Math.floor(f), a = rp.frames[i], next = rp.frames[i + 1]
  // The end of the first half and the next kickoff share one timestamp.
  const b = next?.halfEnd ?? next ?? a
  return { i, a, b, u: f - i, f }
}

function ballAt(rp, { i, a, b, u, f }) {
  if (!u) return a.ball
  return rp.path.sample(f, a.ball, b.ball, rp.path.cuts.has(i + 1) && !rp.halves.has(i + 1))
}

function playerAt({ a, b, u }, k) {
  const A = a.players[k], B = b.players[k]
  // Older recordings may lack the first half endpoint.
  const v = Math.hypot(B[0] - A[0], B[1] - A[1]) > 1.5 ? 0 : u
  const ga = a.gaze?.[k], gb = b.gaze?.[k]
  return {
    x: A[0] + (B[0] - A[0]) * v, y: A[1] + (B[1] - A[1]) * v, facing: A[2] + wrapAngle(B[2] - A[2]) * v,
    gaze: ga === null || ga === undefined ? undefined : ga + wrapAngle((gb ?? ga) - ga) * v,
  }
}

export function sample(rp, t) {
  const step = interval(rp, t)
  const { a, i, u } = step
  const players = rp.roster.map((p, k) => ({
    ...p, ...playerAt(step, k), action: a.actions?.[k], has: a.control === p.id,
  }))
  const goal = u > 0 && rp.path.paths[i + 1]?.some(e => e.kind === 'goal' && e.time <= t + 1e-9)
  const score = goal ? rp.frames[i + 1].score : a.score
  return { t, players, ball: ballAt(rp, step), score, restart: a.restart, index: i }
}

// A trail can skip several observations per point. Check every crossed tick.
function trail(rp, t, seconds, steps, cuts, position, maxJump = Infinity) {
  const points = []
  let previous = 0
  for (let k = 0; k <= steps; k++) {
    const at = t - seconds * k / steps
    if (at < rp.t0) break
    const step = interval(rp, at)
    for (let tick = previous; tick > step.i; tick--) if (cuts.has(tick)) return points
    const p = position(step), last = points.at(-1)
    if (last && Math.hypot(p.x - last.x, p.y - last.y) > maxJump) break
    points.push(p)
    previous = step.i
  }
  return points
}

export function ballTrail(rp, t, seconds = .7, steps = 14) {
  return trail(rp, t, seconds, steps, rp.path.cuts, step => ballAt(rp, step))
}

export function playerTrail(rp, index, t, seconds = 1.6, steps = 16) {
  return trail(rp, t, seconds, steps, rp.halves, step => playerAt(step, index), 3)
}

// A smoothed centre for a following view. Forward and backward passes over
// the finished recording give a gentle lead without touching the match.
// Where a following camera wants to be at each observation: mostly on the
// ball, pulled toward the players around it. A ball set down for a restart
// with no player within reach (on the centre spot after a goal, while
// everyone is still at the other end) is not where the play is: until
// someone gets there the camera stays with the players it was watching.
const reach = 12
function targets(rp) {
  const out = []
  let last
  const mean = (players, x, y) => {
    const near = players.map(p => [Math.hypot(p[0] - x, p[1] - y), p]).sort((a, b) => a[0] - b[0]).slice(0, 6)
    const n = near.length || 1
    return { x: near.reduce((s, [, p]) => s + p[0], 0) / n, y: near.reduce((s, [, p]) => s + p[1], 0) / n, nearest: near[0]?.[0] ?? 0 }
  }
  for (const f of rp.frames) {
    const { x: bx, y: by } = f.ball
    const around = mean(f.players, bx, by)
    const held = !!(f.restart && last && f.players.length && around.nearest > reach)
    if (held) {
      const group = mean(f.players, last.x, last.y)
      last = { x: group.x, y: group.y }
    } else last = f.players.length ? { x: bx * .68 + around.x * .32, y: by * .68 + around.y * .32 } : { x: bx, y: by }
    out.push({ ...last, held })
  }
  return out
}

// How far from that target the play reaches between two match times, in
// metres along the pitch: every player, and the ball while it is in play.
export function playReach(rp, from, to) {
  const at = targets(rp)
  let x = 0, y = 0
  rp.frames.forEach((f, i) => {
    const t = rp.t0 + i / rp.hz
    if (t < from - 1e-9 || t > to + 1e-9) return
    for (const p of at[i].held ? f.players : [...f.players, [f.ball.x, f.ball.y]]) {
      x = Math.max(x, Math.abs(p[0] - at[i].x))
      y = Math.max(y, Math.abs(p[1] - at[i].y))
    }
  })
  return { x, y }
}

export function followTrack(rp, halfW, halfH, pitch, margin) {
  const xs = [], ys = []
  const limX = Math.max(0, pitch.length / 2 + margin.x - halfW), limY = Math.max(0, pitch.width / 2 + margin.y - halfH)
  for (const c of targets(rp)) {
    xs.push(clamp(c.x, -limX, limX))
    ys.push(clamp(c.y, -limY, limY))
  }
  for (const values of [xs, ys]) {
    const k = 1 - Math.exp(-1 / (.75 * rp.hz))
    for (let i = 1; i < values.length; i++) values[i] = values[i - 1] + (values[i] - values[i - 1]) * k
    for (let i = values.length - 2; i >= 0; i--) values[i] = values[i + 1] + (values[i] - values[i + 1]) * k
  }
  return t => {
    const { i, u } = interval(rp, t)
    if (!u) return { x: xs[i], y: ys[i] }
    return { x: xs[i] + (xs[i + 1] - xs[i]) * u, y: ys[i] + (ys[i + 1] - ys[i]) * u }
  }
}
