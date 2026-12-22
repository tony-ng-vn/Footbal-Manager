// A body for a known passage of play, assembled from recorded people.
// The match already decided where each player goes and when the ball is met.
// Search the recordings for the sequence that covers the whole passage: the
// path, the turn, the last steps before a touch and the steps out of it.
// Planning over the passage lets a body prepare for a touch before it comes.
import { Quaternion, Vector3 } from 'three'
import { bend, createSkeleton, jointNames, parents, rest, sides } from './rig.ts'
import { soleHeight } from './boots.ts'

export type Moves = { hz: number, joints: string[], width: number, clips: { name: string, start: number, count: number }[], data: Float32Array }
export type PathPoint = { x: number, y: number, facing: number, gaze?: number }
export type Touch = {
  time: number // seconds
  x: number, y: number, height: number // ball centre
  nx: number, ny: number // direction of the push on the ball
  speed: number // of the ball afterwards
  strike: boolean
}
export type Passage = {
  hz: number
  path: PathPoint[]
  ball: { x: number, y: number, z: number }[]
  touches: Touch[]
}
export type BodyTrack = { hz: number, count: number, width: number, data: Float32Array, picks: { time: number, clip: string, frame: number }[], feet: number[] }

const n = jointNames.length, width = 3 + 4 * n
const index = new Map(jointNames.map((k, i) => [k, i]))
const parent = jointNames.map(k => parents[k] ? index.get(parents[k])! : -1)
const local = jointNames.map(k => new Vector3(...rest[k]).sub(new Vector3(...(rest[parents[k]] ?? [0, 0, 0]))))
const J = (k: string) => index.get(k)!
const hips = J('Hips'), chest = J('Spine2'), neck = J('Neck'), head = J('Head')
const toes = sides.map(s => J(s + 'ToeBase')), ankles = sides.map(s => J(s + 'Foot'))
const thighs = sides.map(s => J(s + 'UpLeg')), knees = sides.map(s => J(s + 'Leg')), hands = sides.map(s => J(s + 'Hand'))
const upper = new Vector3(...rest.LeftLeg).distanceTo(new Vector3(...rest.LeftUpLeg))
const lower = new Vector3(...rest.LeftFoot).distanceTo(new Vector3(...rest.LeftLeg))
const Y = new Vector3(0, 1, 0)

type Pose = { p: Vector3[], q: Quaternion[] }
const blankPose = (): Pose => ({ p: jointNames.map(() => new Vector3()), q: jointNames.map(() => new Quaternion()) })
function forward(d: ArrayLike<number>, at: number, out: Pose) {
  for (let j = 0; j < n; j++) {
    const i = at + 3 + 4 * j, up = parent[j]
    out.q[j].set(d[i], d[i + 1], d[i + 2], d[i + 3])
    if (up < 0) out.p[j].set(d[at], d[at + 1], d[at + 2])
    else {
      out.p[j].copy(local[j]).applyQuaternion(out.q[up]).add(out.p[up])
      out.q[j].premultiply(out.q[up])
    }
  }
}

// Seconds from now, and how much a metre of difference matters there.
const when = [-.2, -.1, .1, .25, .45, .7, 1], matter = [4, 9, 10, 4.5, 2.2, 1, .5]
const look = [0, .2, .5], face = [.9, .8, .5]
const points = when.length + look.length

export type Library = ReturnType<typeof library>
export function library(m: Moves) {
  const hz = m.hz, half = m.data.length / width, frames = 2 * half
  const data = new Float32Array(2 * m.data.length)
  data.set(m.data)
  const swap = jointNames.map(k => index.get(k.replace(/^Left|^Right/, s => s === 'Left' ? 'Right' : 'Left'))!)
  for (let f = 0; f < half; f++) {
    const a = f * width, b = (f + half) * width
    data[b] = -data[a]
    data[b + 1] = data[a + 1]
    data[b + 2] = data[a + 2]
    for (let j = 0; j < n; j++) {
      const i = a + 3 + 4 * swap[j], o = b + 3 + 4 * j
      data[o] = data[i]; data[o + 1] = -data[i + 1]; data[o + 2] = -data[i + 2]; data[o + 3] = data[i + 3]
    }
  }
  const clips = [...m.clips, ...m.clips.map(c => ({ ...c, name: c.name + ' (mirrored)', start: c.start + half }))]
  const last = new Int32Array(frames), owner = new Int16Array(frames)
  const centre = new Float32Array(2 * frames) // smoothed ground path of the pelvis
  const pull = new Float32Array(2 * frames) // its acceleration
  const query = new Float32Array(2 * points * frames)
  // Feet, then hands, relative to the pelvis, with foot velocity.
  const limb = new Float32Array(12 * frames), kick = new Float32Array(6 * frames)
  const trunk = new Float32Array(4 * frames), bent = new Float32Array(frames)
  const down = new Uint8Array(2 * frames)
  const bias = new Float32Array(frames)
  const pose = blankPose(), v = new Vector3()
  for (const [c, clip] of clips.entries()) {
    const { start, count } = clip
    const raw = new Float64Array(2 * count), dir = new Float64Array(2 * count)
    const toe = new Float32Array(6 * count)
    for (let i = 0; i < count; i++) {
      const f = start + i
      last[f] = start + count - 1
      owner[f] = c
      forward(data, f * width, pose)
      raw[2 * i] = data[f * width]; raw[2 * i + 1] = data[f * width + 2]
      v.set(0, 0, 1).applyQuaternion(pose.q[hips])
      let x = v.x, z = v.z
      v.set(0, 0, 1).applyQuaternion(pose.q[chest])
      x += v.x; z += v.z
      const l = Math.hypot(x, z) || 1
      dir[2 * i] = x / l; dir[2 * i + 1] = z / l
      for (const s of [0, 1]) {
        toe.set([pose.p[toes[s]].x, pose.p[toes[s]].y, pose.p[toes[s]].z], 6 * i + 3 * s)
        // Middle of the foot, where the ball is met.
        v.copy(pose.p[ankles[s]]).lerp(pose.p[toes[s]], .6).sub(pose.p[hips])
        limb.set([v.x, v.y + pose.p[hips].y, v.z], 12 * f + 3 * s)
        v.copy(pose.p[hands[s]]).sub(pose.p[hips])
        limb.set([v.x, v.y, v.z], 12 * f + 6 + 3 * s)
      }
      v.set(0, 1, 0).applyQuaternion(pose.q[chest])
      trunk.set([v.x, v.y, v.z, pose.p[hips].y], 4 * f)
      bent[f] = Math.acos(Math.min(1, v.y))
    }
    // Continue the ends in a straight line so that they keep their speed.
    const at = (a: Float64Array, i: number, k: number) => i < 0 ? 2 * a[k] - a[2 * Math.min(count - 1, -i) + k]
      : i >= count ? 2 * a[2 * (count - 1) + k] - a[2 * Math.max(0, 2 * (count - 1) - i) + k] : a[2 * i + k]
    const smoothed = (a: Float64Array, sigma: number) => {
      const out = new Float64Array(a.length), r = Math.ceil(2.5 * sigma)
      for (let i = 0; i < count; i++) for (const k of [0, 1]) {
        let sum = 0, w = 0
        for (let j = -r; j <= r; j++) { const g = Math.exp(-.5 * (j / sigma) ** 2); sum += g * at(a, i + j, k); w += g }
        out[2 * i + k] = sum / w
      }
      return out
    }
    const path = smoothed(raw, .13 * hz), way = smoothed(dir, .1 * hz)
    const beyond = (i: number, k: number) => {
      if (i >= 0 && i < count) return path[2 * i + k]
      const e = i < 0 ? 0 : count - 1, step = Math.min(6, count - 1), g = i < 0 ? step : count - 1 - step
      return path[2 * e + k] + (path[2 * e + k] - path[2 * g + k]) / step * Math.abs(i - e)
    }
    const ball = /^(102|78)_/.test(clip.name) && !/NoBall|Defensive/.test(clip.name)
    for (let i = 0; i < count; i++) {
      const f = start + i
      centre[2 * f] = path[2 * i]; centre[2 * f + 1] = path[2 * i + 1]
      for (const k of [0, 1]) pull[2 * f + k] = (beyond(i + 6, k) - 2 * path[2 * i + k] + beyond(i - 6, k)) * (hz / 6) ** 2
      for (const [k, t] of when.entries()) {
        const w = Math.sqrt(matter[k]), g = i + Math.round(t * hz)
        query[2 * (f * points + k)] = w * (beyond(g, 0) - path[2 * i])
        query[2 * (f * points + k) + 1] = w * (beyond(g, 1) - path[2 * i + 1])
      }
      for (const [k, t] of look.entries()) {
        const w = Math.sqrt(face[k]), g = Math.min(count - 1, i + Math.round(t * hz)), o = 2 * (f * points + when.length + k)
        const l = Math.hypot(way[2 * g], way[2 * g + 1]) || 1
        query[o] = w * way[2 * g] / l; query[o + 1] = w * way[2 * g + 1] / l
      }
      const a = Math.max(0, i - 1), b = Math.min(count - 1, i + 1)
      for (const s of [0, 1]) {
        const o = 6 * f + 3 * s
        for (const k of [0, 1, 2]) kick[o + k] = (toe[6 * b + 3 * s + k] - toe[6 * a + 3 * s + k]) * hz / Math.max(1, b - a)
        const speed = Math.hypot(kick[o], kick[o + 1], kick[o + 2])
        down[2 * f + s] = speed < .75 && toe[6 * i + 3 * s + 1] < .085 ? 1 : 0
      }
      // Hands guide a basketball in some of these. Prefer a free pair of arms.
      const remaining = count - 1 - i
      bias[f] = (ball ? .12 : 0) + Math.max(0, 1 - remaining / (.35 * hz)) * .5
    }
    for (const s of [0, 1]) for (let i = 1; i < count - 1; i++) {
      const o = 2 * (start + i) + s
      if (down[o - 2] === down[o + 2]) down[o] = down[o - 2]
    }
  }
  return { hz, frames, data, clips, owner, last, centre, pull, query, limb, kick, trunk, bent, down, bias }
}

const step = 6 // recorded frames between choices, a tenth of a second
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const smooth = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) }

// Positions between observations keep their velocity.
function follow(p: Passage) {
  const { hz, path } = p, end = path.length - 1
  const angle = new Float64Array(path.length)
  path.forEach((q, i) => { angle[i] = i ? angle[i - 1] + wrap(q.facing - path[i - 1].facing) : q.facing })
  const get = (i: number, k: 'x' | 'y') => i < 0 ? path[0][k] + (path[0][k] - path[Math.min(1, end)][k]) * -i
    : i > end ? path[end][k] + (path[end][k] - path[Math.max(0, end - 1)][k]) * (i - end) : path[i][k]
  const cubic = (a: number, b: number, c: number, d: number, t: number) =>
    b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  return (time: number) => {
    const u = time * hz, i = Math.floor(u), t = u - i
    const e = Math.max(0, Math.min(end - 1, i)), w = Math.max(0, Math.min(1, u - e))
    return { x: cubic(get(i - 1, 'x'), get(i, 'x'), get(i + 1, 'x'), get(i + 2, 'x'), t),
      y: cubic(get(i - 1, 'y'), get(i, 'y'), get(i + 1, 'y'), get(i + 2, 'y'), t),
      facing: angle[e] + w * (angle[Math.min(end, e + 1)] - angle[e]) }
  }
}

// Even out the 20 Hz decisions once. Search, balance and hips share the result.
function even(p: Passage, hz: number, seconds: number) {
  const raw = follow(p), before = Math.ceil(.5 * hz), n = before + Math.ceil((seconds + 1.4) * hz)
  const smoothed = (a: Float64Array, sigma: number) => {
    const out = new Float64Array(a.length), r = Math.ceil(2.5 * sigma)
    for (let i = 0; i < a.length; i++) {
      let sum = 0, w = 0
      for (let j = -r; j <= r; j++) { const g = Math.exp(-.5 * (j / sigma) ** 2); sum += g * a[Math.max(0, Math.min(a.length - 1, i + j))]; w += g }
      out[i] = sum / w
    }
    return out
  }
  const lines = [new Float64Array(n), new Float64Array(n), new Float64Array(n)]
  for (let i = 0; i < n; i++) { const q = raw((i - before) / hz); lines[0][i] = q.x; lines[1][i] = q.y; lines[2][i] = q.facing }
  const [x, y, facing] = [smoothed(lines[0], .045 * hz), smoothed(lines[1], .045 * hz), smoothed(lines[2], .06 * hz)]
  const push = [x, y].map(a => smoothed(a.map((v, i) => i < 1 || i > n - 2 ? 0 : (a[i + 1] - 2 * v + a[i - 1]) * hz * hz), .085 * hz))
  return (time: number) => {
    const u = Math.max(0, Math.min(n - 1.001, time * hz + before)), i = Math.floor(u), t = u - i
    const mix = (a: Float64Array) => a[i] + t * (a[i + 1] - a[i])
    return { x: mix(x), y: mix(y), facing: mix(facing), ax: mix(push[0]), ay: mix(push[1]) }
  }
}

const crowd = 420, fresh = 170, sources = 130
function choose(lib: Library, p: Passage, at: ReturnType<typeof even>, seconds: number) {
  const { frames, query, limb, kick, trunk, bent, last, bias, down, hz } = lib
  const steps = Math.ceil(seconds * hz / step) + 1
  const cost = new Float32Array(frames), turnX = new Float32Array(frames), turnY = new Float32Array(frames)
  const best = new Float32Array(frames).fill(Infinity), back = new Int32Array(frames)
  let crowdNow: number[] = [], total = new Float32Array(0)
  const history: { frame: Int32Array, from: Int32Array, tx: Float32Array, ty: Float32Array }[] = []
  const q = new Float32Array(2 * points)
  let previousTurn: { x: Float32Array, y: Float32Array } = { x: new Float32Array(0), y: new Float32Array(0) }
  for (let i = 0; i < steps; i++) {
    const t = i * step / hz, here = at(t)
    let energy = 0
    for (const [k, d] of when.entries()) {
      const w = Math.sqrt(matter[k]), g = at(t + d)
      q[2 * k] = w * (g.x - here.x); q[2 * k + 1] = w * (g.y - here.y)
    }
    for (const [k, d] of look.entries()) {
      const w = Math.sqrt(face[k]), g = at(t + d).facing, o = 2 * (when.length + k)
      q[o] = w * Math.cos(g); q[o + 1] = w * Math.sin(g)
    }
    for (let k = 0; k < 2 * points; k++) energy += q[k] * q[k]
    const soon = p.touches.filter(e => e.time > t - .06 && e.time < t + .5)
    // Run upright at ease. Get low to push, brake, turn or play the ball.
    const i0 = Math.min(p.ball.length - 1, Math.round(t * p.hz))
    const push = Math.hypot(here.ax, here.ay)
    const close = Math.max(0, 1 - Math.hypot(p.ball[i0].x - here.x, p.ball[i0].y - here.y) / 4)
    const low = .17 + Math.min(.4, .05 * push) + .12 * close
    const goals = soon.map(e => {
      const g = at(e.time), ahead = Math.round((e.time - t) * hz)
      return { ahead, x: e.x - .17 * e.nx - g.x, y: e.y - .17 * e.ny - g.y, height: Math.max(.07, Math.min(.5, e.height - .02)),
        vx: e.nx * Math.min(13, e.speed * .8), vy: e.ny * Math.min(13, e.speed * .8), strike: e.strike,
        w: Math.abs(e.time - t) < .06 ? 1 : .45 }
    })
    for (let f = 0; f < frames; f++) {
      // The best turn of a recording onto the path has a closed form.
      let a = 0, b = 0, own = 0
      const o = 2 * points * f
      for (let k = 0; k < 2 * points; k += 2) {
        const x = query[o + k], y = query[o + k + 1]
        a += q[k] * x + q[k + 1] * y
        b += q[k + 1] * x - q[k] * y
        own += x * x + y * y
      }
      const l = Math.sqrt(a * a + b * b) || 1
      const c = a / l, s = b / l
      turnX[f] = c; turnY[f] = s
      let value = energy + own - 2 * l + bias[f] + 4.5 * (bent[f] - low) ** 2
      for (const g of goals) {
        const e = Math.min(last[f], Math.max(0, f + g.ahead))
        let least = Infinity
        for (let side = 0; side < 2; side++) {
          const u = 12 * e + 3 * side, x = limb[u], z = limb[u + 2]
          const dx = x * c - z * s - g.x, dy = x * s + z * c - g.y, dh = limb[u + 1] - g.height
          let miss = 7 * (dx * dx + dy * dy) + 4 * dh * dh + (down[2 * e + side] ? .7 : 0)
          if (g.strike) {
            const n = 6 * e + 3 * side, vx = kick[n] * c - kick[n + 2] * s - g.vx, vy = kick[n] * s + kick[n + 2] * c - g.vy
            miss += .02 * (vx * vx + vy * vy)
          }
          least = Math.min(least, miss)
        }
        value += g.w * least
      }
      cost[f] = value
    }
    const found: number[] = []
    for (let f = 0; f < frames; f += step) {
      let top = f
      for (let g = f + 1; g < Math.min(frames, f + step); g++) if (cost[g] < cost[top]) top = g
      found.push(top)
    }
    found.sort((a, b) => cost[a] - cost[b])
    found.length = fresh
    const touched: number[] = []
    const offer = (f: number, value: number, from: number) => {
      if (value >= best[f]) return
      if (best[f] === Infinity) touched.push(f)
      best[f] = value
      back[f] = from
    }
    if (!i) for (const f of found) offer(f, cost[f], -1)
    else {
      for (let k = 0; k < crowdNow.length; k++) {
        const f = crowdNow[k]
        // A person can take the same step a little faster or slower.
        for (const r of [step, step - 1, step + 1]) {
          if (f + r > last[f]) continue
          const side = turnX[f + r] * previousTurn.x[k] + turnY[f + r] * previousTurn.y[k]
          offer(f + r, total[k] + cost[f + r] + (r === step ? 0 : .03) + 1.5 * (1 - side), k)
        }
      }
      const few = Math.min(sources, crowdNow.length)
      for (const f of found) {
        const c = turnX[f], s = turnY[f]
        for (let k = 0; k < few; k++) {
          const from = Math.min(last[crowdNow[k]], crowdNow[k] + step)
          let gap = total[k] + .55 + cost[f]
          if (gap >= best[f]) continue
          const pc = previousTurn.x[k], ps = previousTurn.y[k]
          gap += 2.5 * (1 - (c * pc + s * ps))
          const dh = trunk[4 * f + 3] - trunk[4 * from + 3]
          gap += 12 * dh * dh
          let x = trunk[4 * f] * c - trunk[4 * f + 2] * s - trunk[4 * from] * pc + trunk[4 * from + 2] * ps
          let y = trunk[4 * f] * s + trunk[4 * f + 2] * c - trunk[4 * from] * ps - trunk[4 * from + 2] * pc
          gap += 4 * (x * x + y * y)
          for (let j = 0; j < 4 && gap < best[f]; j++) {
            const a = 12 * f + 3 * j, b = 12 * from + 3 * j
            x = limb[a] * c - limb[a + 2] * s - limb[b] * pc + limb[b + 2] * ps
            y = limb[a] * s + limb[a + 2] * c - limb[b] * ps - limb[b + 2] * pc
            const z = limb[a + 1] - limb[b + 1]
            gap += (j < 2 ? 8 : 1) * (x * x + y * y + z * z)
          }
          for (let j = 0; j < 2 && gap < best[f]; j++) {
            const a = 6 * f + 3 * j, b = 6 * from + 3 * j
            x = kick[a] * c - kick[a + 2] * s - kick[b] * pc + kick[b + 2] * ps
            y = kick[a] * s + kick[a + 2] * c - kick[b] * ps - kick[b + 2] * pc
            const z = kick[a + 1] - kick[b + 1]
            gap += .09 * (x * x + y * y + z * z)
          }
          offer(f, gap, k)
        }
      }
    }
    touched.sort((a, b) => best[a] - best[b] || a - b)
    const kept = touched.slice(0, crowd)
    history.push({ frame: Int32Array.from(kept), from: Int32Array.from(kept, f => back[f]),
      tx: Float32Array.from(kept, f => turnX[f]), ty: Float32Array.from(kept, f => turnY[f]) })
    total = Float32Array.from(kept, f => best[f])
    previousTurn = { x: history[i].tx, y: history[i].ty }
    crowdNow = kept
    for (const f of touched) best[f] = Infinity
  }
  const picks: { frame: number, turn: number, jump: boolean }[] = Array(steps)
  for (let i = steps - 1, k = 0; i >= 0; i--) {
    const h = history[i], from = h.from[k], frame = h.frame[k]
    const before = i ? history[i - 1].frame[from] : -100
    picks[i] = { frame, turn: Math.atan2(h.ty[k], h.tx[k]), jump: !i || frame - before < step - 1 || frame - before > step + 1 || lib.owner[frame] !== lib.owner[before] }
    k = from
  }
  return picks
}

const settle = 13 // 1/s, how fast a body gives up the pose it came from
class Drift {
  x = new Float64Array(3)
  v = new Float64Array(3)
  start(x: number[], v: number[], limit: number) {
    const l = Math.hypot(...v), s = l > limit ? limit / l : 1
    this.x.set(x)
    this.v.set(v.map(a => a * s))
  }
  ahead(dt: number) {
    const e = Math.exp(-settle * dt)
    for (let k = 0; k < 3; k++) {
      const a = this.v[k] + settle * this.x[k]
      this.x[k] = (this.x[k] + a * dt) * e
      this.v[k] = (this.v[k] - settle * a * dt) * e
    }
  }
}
const spinOf = (q: Quaternion) => {
  const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z)
  const a = l < 1e-7 ? 2 : 2 * Math.atan2(l, q.w * s) / l
  return [q.x * a * s, q.y * a * s, q.z * a * s]
}
const axis = new Vector3()
const fromSpin = (x: ArrayLike<number>, out: Quaternion) => {
  axis.set(x[0], x[1], x[2])
  const l = axis.length()
  return l < 1e-7 ? out.identity() : out.setFromAxisAngle(axis.multiplyScalar(1 / l), l)
}

export function embody(lib: Library, p: Passage): BodyTrack {
  const { hz, data, centre, pull, down } = lib
  const seconds = (p.path.length - 1) / p.hz, count = Math.floor(seconds * hz) + 1, dt = 1 / hz
  const at = even(p, hz, seconds)
  const picks = choose(lib, p, at, seconds)
  // Smooth the turn within each recording. A change of recording is blended below.
  const turns = picks.map((q, i) => {
    let sum = 0, w = 0
    for (const d of [1, -1]) for (let j = d > 0 ? 0 : -1; Math.abs(j) < 5; j += d) {
      const k = i + j
      if (k < 0 || k >= picks.length || (d > 0 && j > 0 && picks[k].jump) || (d < 0 && picks[k + 1].jump)) break
      const g = Math.exp(-.5 * (j / 1.8) ** 2)
      sum += g * wrap(picks[k].turn - q.turn); w += g
    }
    return q.turn + sum / w
  })
  const width = 3 + 4 * n, out = new Float32Array(width * count)
  const source = (k: number, f: number, turn: number, time: number, o: Float64Array) => {
    const a = Math.max(0, Math.floor(f)), b = Math.min(lib.last[a], a + 1), w = f - a, here = at(time)
    const mix = (i: number, d: Float32Array, m: number, c = 0) => d[a * m + c + i] * (1 - w) + d[b * m + c + i] * w
    const x = mix(0, data, width) - mix(0, centre, 2), z = mix(2, data, width) - mix(1, centre, 2)
    const c = Math.cos(turn), s = Math.sin(turn)
    o[0] = here.x + x * c - z * s; o[1] = mix(1, data, width); o[2] = here.y + x * s + z * c
    for (let j = 0; j < n; j++) {
      const i = 3 + 4 * j
      let l = 0, sign = 0
      for (let e = 0; e < 4; e++) sign += data[a * width + i + e] * data[b * width + i + e]
      for (let e = 0; e < 4; e++) { o[i + e] = data[a * width + i + e] * (1 - w) + data[b * width + i + e] * w * (sign < 0 ? -1 : 1); l += o[i + e] ** 2 }
      l = Math.sqrt(l)
      for (let e = 0; e < 4; e++) o[i + e] /= l
    }
    // World yaw runs the other way about the vertical axis.
    qa.setFromAxisAngle(Y, -turn).multiply(qb.set(o[3], o[4], o[5], o[6]))
    // Balance whatever push the path asks for beyond the recorded one.
    const px = pull[2 * a] * c - pull[2 * a + 1] * s, py = pull[2 * a] * s + pull[2 * a + 1] * c
    tilts[k][0] = here.ax - px
    tilts[k][1] = here.ay - py
    o[3] = qa.x; o[4] = qa.y; o[5] = qa.z; o[6] = qa.w
    return a
  }
  const qa = new Quaternion(), qb = new Quaternion(), qc = new Quaternion()
  const tilts = [[0, 0], [0, 0]]
  const now = new Float64Array(width), past = new Float64Array(width), shown = [new Float64Array(width), new Float64Array(width)]
  const drift = Array.from({ length: n }, () => new Drift()), slide = new Drift()
  const contact = new Uint8Array(2 * count), lean = [0, 0]
  let applied = 0
  for (let i = 0; i < count; i++) {
    const time = i * dt, k = Math.min(picks.length - 1, Math.floor(i / step)), part = i / step - k
    const here = picks[k], next = picks[k + 1]
    const joined = next && !next.jump
    const f = here.frame + part * (joined ? next.frame - here.frame : step)
    const turn = turns[k] + (joined ? part * wrap(turns[k + 1] - turns[k]) : 0)
    const limit = lib.last[here.frame]
    const a = source(0, Math.min(limit, f), turn, time, now)
    if (i && !part && here.jump) {
      // Take over from the shown pose, including how fast each joint was moving.
      const [p1, p2] = shown
      source(1, Math.max(limit - lib.clips[lib.owner[here.frame]].count + 1, f - 1), turn, time - dt, past)
      slide.start([0, 1, 2].map(e => p1[e] + (p1[e] - p2[e]) - now[e]), [0, 1, 2].map(e => (p1[e] - p2[e] - now[e] + past[e]) * hz), 2.5)
      for (let j = 0; j < n; j++) {
        const o = 3 + 4 * j
        qa.fromArray(p1 as any, o); qb.fromArray(p2 as any, o).invert()
        qb.premultiply(qa) // last movement of the joint
        const v1 = spinOf(qb)
        qa.premultiply(qb)
        qb.fromArray(now as any, o); qc.fromArray(past as any, o).invert()
        const v2 = spinOf(qc.premultiply(qb))
        const x = spinOf(qa.multiply(qb.invert()))
        drift[j].start(x, v1.map((v, e) => (v - v2[e]) * hz), 14)
      }
    } else if (i) { slide.ahead(dt); drift.forEach(d => d.ahead(dt)) }
    shown[1].set(shown[0])
    const o = shown[0]
    for (let e = 0; e < 3; e++) o[e] = now[e] + slide.x[e]
    for (let j = 0; j < n; j++) {
      const e = 3 + 4 * j
      fromSpin(drift[j].x, qa).multiply(qb.fromArray(now as any, e)).normalize().toArray(o as any, e)
    }
    for (const e of [0, 1]) lean[e] += .12 * (Math.max(-5, Math.min(5, tilts[0][e])) - lean[e])
    out.set(o, i * width)
    // Lean with the push. The world axis is up x push.
    applied = Math.hypot(lean[0], lean[1])
    if (applied > .01) {
      qa.setFromAxisAngle(axis.set(lean[1] / applied, 0, -lean[0] / applied), .4 * Math.atan(applied / 9.81))
      qa.multiply(qb.fromArray(o as any, 3)).toArray(out, i * width + 3)
    }
    for (const s of [0, 1]) contact[2 * i + s] = down[2 * a + s]
  }
  const feet = finish(lib, p, out, contact, count)
  return { hz, count, width, data: out, feet,
    picks: picks.flatMap((q, i) => q.jump ? [{ time: i * step / hz, clip: lib.clips[lib.owner[q.frame]].name, frame: q.frame }] : []) }
}

// Plant the feet, meet the ball and look at the play.
function finish(lib: Library, p: Passage, out: Float32Array, contact: Uint8Array, count: number) {
  const { hz } = lib, dt = 1 / hz
  const pose = blankPose(), { joints } = createSkeleton()
  const middle = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), pole = new Vector3()
  const q = new Quaternion(), r = new Quaternion(), w = new Quaternion()
  // Which foot is nearer at each touch, and how far it still has to go.
  const reach = p.touches.map(e => {
    const i = Math.round(e.time * hz)
    if (i < 0 || i >= count) return
    forward(out, i * width, pose)
    const target = new Vector3(e.x - .17 * e.nx, Math.max(.07, Math.min(.6, e.height - .02)), e.y - .17 * e.ny)
    const options = [0, 1].map(s => {
      middle.copy(pose.p[ankles[s]]).lerp(pose.p[toes[s]], .6)
      const d = target.clone().sub(middle)
      return { s, d, score: d.length() + .12 * contact[2 * i + s] }
    }).sort((x, y) => x.score - y.score)
    const { s, d } = options[0]
    if (d.length() > .55) d.setLength(.55)
    return { time: e.time, side: s, d, strike: e.strike }
  })
  const lock = [0, 1].map(() => ({ on: false, spent: false, x: 0, z: 0, dx: 0, dz: 0, up: 0 }))
  let drop = 0, sinking = 0, yaw = 0, pitch = 0, looking = false
  const bodyBall = new Vector3()
  for (let i = 0; i < count; i++) {
    const time = i * dt, at = i * width
    forward(out, at, pose)
    for (const [j, k] of jointNames.entries()) joints[k].quaternion.fromArray(out, at + 3 + 4 * j)
    joints.Hips.position.set(out[at], out[at + 1], out[at + 2])
    joints.Hips.updateMatrixWorld(true)
    const want = [0, 1].map(s => {
      const l = lock[s], toe = pose.p[toes[s]]
      let touch = 0
      const move = new Vector3()
      for (const e of reach) if (e && e.side === s) {
        const lead = e.strike ? .2 : .26, tail = .2
        const g = time < e.time ? smooth(1 - (e.time - time) / lead) : smooth(1 - (time - e.time) / tail)
        if (g > touch) { touch = g; move.copy(e.d).multiplyScalar(g) }
      }
      const planted = contact[2 * i + s] === 1 && touch < .15
      if (!planted) l.spent = false
      if (planted && !l.on && !l.spent) { l.on = true; l.x = toe.x + l.dx; l.z = toe.z + l.dz }
      if (l.on) {
        l.dx = l.x - toe.x; l.dz = l.z - toe.z
        if (!planted) l.on = false
        else if (Math.hypot(l.dx, l.dz) > .26) { l.on = false; l.spent = true }
      }
      if (!l.on) { const k = Math.exp(-14 * dt); l.dx *= k; l.dz *= k }
      const low = soleHeight(sides[s], joints[sides[s] + 'Foot'], joints[sides[s] + 'ToeBase'])
      const ground = contact[2 * i + s] && touch < .15 ? -low : Math.max(0, -low - l.up)
      l.up += .35 * ((contact[2 * i + s] && touch < .15 ? ground : 0) - l.up)
      const lift = Math.max(l.up, -low - move.y)
      return pose.p[ankles[s]].clone().add(move).add(a.set(l.dx, lift, l.dz))
    })
    // A leg that cannot reach its place lowers the hips.
    let need = 0
    for (const s of [0, 1]) {
      a.copy(want[s]).sub(pose.p[thighs[s]])
      const flat = Math.hypot(a.x, a.z), full = (upper + lower) * .995
      const tall = Math.sqrt(Math.max(0, full * full - flat * flat))
      if (contact[2 * i + s]) need = Math.max(need, -a.y - tall)
    }
    sinking += (150 * (Math.min(.12, need) - drop) - 24 * sinking) * dt
    drop += sinking * dt
    out[at + 1] -= drop
    for (const s of [0, 1]) {
      const hip = pose.p[thighs[s]].clone()
      hip.y -= drop
      a.copy(want[s]).sub(hip)
      const length = Math.min(a.length(), (upper + lower) * .998)
      a.normalize()
      pole.copy(pose.p[knees[s]]).sub(pose.p[thighs[s]])
      const front = b.set(0, 0, 1).applyQuaternion(pose.q[thighs[s]])
      pole.addScaledVector(a, -pole.dot(a)).addScaledVector(front, .05)
      const knee = bend(c.set(0, 0, 0), a, length, upper, lower, pole.clone()).clone()
      // Swing each bone onto its new line and keep its recorded twist.
      const swing = (joint: number, child: number, to: Vector3, up: Quaternion) => {
        b.copy(pose.p[child]).sub(pose.p[joint]).normalize()
        r.setFromUnitVectors(b, to.clone().normalize()).multiply(pose.q[joint])
        q.copy(up).invert().multiply(r).toArray(out, at + 3 + 4 * joint)
        return r.clone()
      }
      const thigh = swing(thighs[s], knees[s], knee, pose.q[hips])
      const shin = swing(knees[s], ankles[s], a.multiplyScalar(length).sub(knee), thigh)
      q.copy(shin).invert().multiply(pose.q[ankles[s]]).toArray(out, at + 3 + 4 * ankles[s])
    }
    // Eyes. The recorded person was watching something else.
    const u = Math.min(p.path.length - 1, time * p.hz), k = Math.floor(u), t = u - k
    const b0 = p.ball[k], b1 = p.ball[Math.min(p.ball.length - 1, k + 1)]
    bodyBall.set(b0.x + t * (b1.x - b0.x), .11 + b0.z + t * (b1.z - b0.z), b0.y + t * (b1.y - b0.y)).sub(pose.p[head])
    const far = Math.hypot(bodyBall.x, bodyBall.z)
    const gaze = p.path[k].gaze, seen = gaze ?? Math.atan2(bodyBall.z, bodyBall.x)
    const watching = Math.abs(wrap(seen - Math.atan2(bodyBall.z, bodyBall.x))) < .35
    a.set(0, 0, 1).applyQuaternion(pose.q[chest])
    const ahead = Math.atan2(a.z, a.x)
    const wantYaw = Math.max(-1.25, Math.min(1.25, wrap(seen - ahead)))
    const wantPitch = watching ? Math.max(-.2, Math.min(.85, -Math.atan2(bodyBall.y, far))) : .08
    if (!looking) { yaw = wantYaw; pitch = wantPitch; looking = true }
    yaw += .11 * (wantYaw - yaw)
    pitch += .11 * (wantPitch - pitch)
    // World yaw then a nod about the turned sideways axis.
    const world = ahead + yaw
    q.setFromAxisAngle(Y, Math.PI / 2 - world).multiply(r.setFromAxisAngle(b.set(1, 0, 0), pitch))
    w.copy(pose.q[head]).slerp(q, .8)
    const mid = pose.q[neck].clone().slerp(w, .4)
    q.copy(pose.q[parent[neck]]).invert().multiply(mid).toArray(out, at + 3 + 4 * neck)
    q.copy(mid).invert().multiply(w).toArray(out, at + 3 + 4 * head)
  }
  return reach.map(e => e?.side ?? -1)
}

export function sample(track: BodyTrack, time: number, joints: Record<string, { position: Vector3, quaternion: Quaternion }>) {
  const f = Math.max(0, Math.min(track.count - 1, time * track.hz)), a = Math.floor(f), b = Math.min(track.count - 1, a + 1), t = f - a
  const d = track.data, i = a * width, j = b * width
  joints.Hips.position.set(d[i] + t * (d[j] - d[i]), d[i + 1] + t * (d[j + 1] - d[i + 1]), d[i + 2] + t * (d[j + 2] - d[i + 2]))
  for (const [k, name] of jointNames.entries()) {
    joints[name].quaternion.fromArray(d, i + 3 + 4 * k).slerp(next.fromArray(d, j + 3 + 4 * k), t)
  }
}
const next = new Quaternion()
