// Read a recorded match at any time between its 20 Hz observations.
// Presentation only: the recording stays authoritative, nothing is re-simulated.
import { clamp } from './theme.js'

const ballKinds = new Set(['touch', 'strike', 'out', 'goal'])
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a))

export function prepare(r) {
  const hz = r.meta.hz, first = r.frames[0].tick, n = r.frames.length
  // Events between observation i and i + 1 bend the ball path inside that step.
  const within = new Map()
  for (const e of r.events) {
    const i = Math.ceil(e.time * hz - 1e-9) - first - 1
    if (i < 0 || i >= n - 1 || !ballKinds.has(e.kind)) continue
    if (!within.has(i)) within.set(i, [])
    within.get(i).push(e)
  }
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
  return { ...r, hz, first, n, t0: first / hz, t1: (first + n - 1) / hz, within, plays, goals }
}

function ballAt(rp, i, u) {
  const a = rp.frames[i].ball, b = rp.frames[i + 1].ball
  const events = rp.within.get(i)
  // A placement for a restart is a cut, not a flight.
  const cut = Math.hypot(b[0] - a[0], b[1] - a[1]) > 2.6 ||
    (!!events?.some(e => e.kind === 'goal' || e.kind === 'out') && rp.frames[i + 1].restart && !rp.frames[i].restart)
  if (!events && !cut) return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u, cut: false }
  let px = a[0], py = a[1], pu = 0
  const tick = rp.first + i
  for (const e of events ?? []) {
    const eu = clamp(e.time * rp.hz - tick)
    if (u <= eu) {
      const k = eu > pu ? (u - pu) / (eu - pu) : 1
      return { x: px + (e.position.x - px) * k, y: py + (e.position.y - py) * k, z: cut ? a[2] : a[2] + (b[2] - a[2]) * u, cut }
    }
    px = e.position.x; py = e.position.y; pu = eu
  }
  if (cut) return { x: px, y: py, z: a[2], cut }
  const k = pu < 1 ? (u - pu) / (1 - pu) : 1
  return { x: px + (b[0] - px) * k, y: py + (b[1] - py) * k, z: a[2] + (b[2] - a[2]) * u, cut }
}

export function sample(rp, t) {
  const f = clamp((t - rp.t0) * rp.hz, 0, rp.n - 1)
  const i = Math.min(rp.n - 2, Math.floor(f)), u = f - i
  const a = rp.frames[i], b = rp.frames[i + 1]
  const players = rp.roster.map((p, k) => {
    const A = a.players[k], B = b.players[k]
    // A repositioning for a kickoff is a cut as well.
    const v = Math.hypot(B[0] - A[0], B[1] - A[1]) > 1.5 ? 0 : u
    const ga = a.gaze?.[k], gb = b.gaze?.[k]
    return {
      ...p, x: A[0] + (B[0] - A[0]) * v, y: A[1] + (B[1] - A[1]) * v, facing: A[2] + wrapAngle(B[2] - A[2]) * v,
      gaze: ga === null || ga === undefined ? undefined : ga + wrapAngle((gb ?? ga) - ga) * v,
      action: a.actions?.[k], has: a.control === p.id,
    }
  })
  let score = a.score
  if (u > 0 && rp.within.get(i)?.some(e => e.kind === 'goal' && e.time <= t + 1e-9)) score = b.score
  return { t, players, ball: ballAt(rp, i, u), score, restart: a.restart, index: i }
}

// Recent ball positions for a tail, stopping at a placement.
export function ballTrail(rp, t, seconds = .7, steps = 14) {
  const points = []
  let last
  for (let k = 0; k <= steps; k++) {
    const at = t - seconds * k / steps
    if (at < rp.t0) break
    const f = clamp((at - rp.t0) * rp.hz, 0, rp.n - 1), i = Math.min(rp.n - 2, Math.floor(f))
    const p = ballAt(rp, i, f - i)
    if (last && Math.hypot(p.x - last.x, p.y - last.y) > 2.6 * (seconds / steps * rp.hz + 1)) break
    points.push(p)
    last = p
  }
  return points
}

export function playerTrail(rp, index, t, seconds = 1.6, steps = 16) {
  const points = []
  let last
  for (let k = 0; k <= steps; k++) {
    const at = t - seconds * k / steps
    if (at < rp.t0) break
    const f = clamp((at - rp.t0) * rp.hz, 0, rp.n - 1), i = Math.min(rp.n - 2, Math.floor(f)), u = f - i
    const A = rp.frames[i].players[index], B = rp.frames[i + 1].players[index]
    const v = Math.hypot(B[0] - A[0], B[1] - A[1]) > 1.5 ? 0 : u
    const p = { x: A[0] + (B[0] - A[0]) * v, y: A[1] + (B[1] - A[1]) * v }
    if (last && Math.hypot(p.x - last.x, p.y - last.y) > 3) break
    points.push(p)
    last = p
  }
  return points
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
    const [bx, by] = f.ball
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
    for (const p of at[i].held ? f.players : [...f.players, f.ball]) {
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
    const f = clamp((t - rp.t0) * rp.hz, 0, rp.n - 1), i = Math.min(rp.n - 2, Math.floor(f)), u = f - i
    return { x: xs[i] + (xs[i + 1] - xs[i]) * u, y: ys[i] + (ys[i + 1] - ys[i]) * u }
  }
}
