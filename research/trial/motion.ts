import { Bone, SkinnedMesh, Quaternion, Vector3 } from 'three'
import { createSkeleton, jointNames, sides, prefix } from '../../src/body/rig.ts'
import { soleHeight } from '../../src/body/boots.ts'
import { actions, loadMovements } from '../../src/body/movement.ts'
import { reach } from '../../artifacts/trial/ik.ts'
export const { sin, cos, hypot, atan2, abs, min, max, PI } = Math
export const wrap = (h: number) => atan2(sin(h), cos(h))
export const clamp = (n: number, r = 1) => max(-r, min(r, n))
export type State = {
  x: number
  z: number
  h: number
  v: number
  w: number
  s: number
  dx: number
  dz: number
  face: number
  kick: number
}
type Pose = { pose: number[]; x: number; z: number; h: number }
type Sample = Pose & { id: string; i: number; f: number[]; speed: number }
const db: Record<string, Sample[]> = {},
  pool: Sample[] = []
const { joints } = createSkeleton()
const q = new Quaternion()
function put(j: Record<string, Bone>, p: number[], t = 1) {
  j.Hips.position.lerp(new Vector3().fromArray(p), t)
  jointNames.forEach((k, i) => j[k].quaternion.slerp(q.fromArray(p, 3 + 4 * i).normalize(), t))
}
function features(j: Record<string, Bone>, last: number[], hz: number) {
  const a: number[] = []
  for (const side of sides) {
    const foot = j[side + 'Foot'],
      v = foot.matrixWorld.elements
    const off = a.length
    a.push(v[12] * 3, v[13] * 3, v[14] * 3)
    for (let k = 0; k < 3; k++) a.push((a[off + k] - (last[off + k] ?? a[off + k])) * hz * 0.038)
    a.push(soleHeight(side, foot, j[side + 'ToeBase']) < 0.035 ? 0.63 : 0)
  }
  for (const k of ['LeftHand', 'RightHand', 'Head']) a.push(...j[k].matrixWorld.elements.slice(12, 15))
  return a
}
export async function build() {
  const motion = await loadMovements()
  const raw: Record<string, Pose[]> = await (await fetch('/artifacts/trial/clips.json')).json()
  for (const id of actions) {
    const { samples, count, hz, stride, duration } = motion.tracks[id]
    raw[id] = Array.from({ length: Math.round(duration * 60) }, (_, i) => {
      const offset = Math.round((i * hz) / 60) * motion.width
      const d = (stride * i) / (duration * 60)
      return {
        pose: Array.from(samples.slice(offset, offset + 3 + 4 * jointNames.length)),
        x: id === 'SideLeft' ? d : id === 'SideRight' ? -d : 0,
        z: id.startsWith('Side') ? 0 : d,
        h: 0,
      }
    })
  }
  for (const [id, clip] of Object.entries(raw)) {
    let last: number[] = []
    db[id] = clip.map((p, i) => {
      put(joints, p.pose)
      joints.Hips.updateMatrixWorld(true)
      const f = features(joints, last, 60)
      last = f
      const point = (n: number) => {
        const k = i + n,
          b = clip[min(k, clip.length - 1)],
          extra = id.startsWith('16') ? 0 : max(0, k - clip.length + 1)
        const x = b.x - p.x + extra * clip[1].x,
          z = b.z - p.z + extra * clip[1].z
        return [x * cos(p.h) - z * sin(p.h), x * sin(p.h) + z * cos(p.h), b.h - p.h]
      }
      const [x, z] = point(6),
        speed = hypot(x, z) * 10
      f.push(x * 4, z * 4)
      for (const n of [12, 30]) {
        const [x, z, h] = point(n)
        f.push(x * 2, z * 2, sin(h) * 1.4, cos(h) * 1.4)
      }
      f.push(id === 'Kick' ? 6 : 0, id === 'Kick' ? i / 9 : 0)
      const sample = { ...p, id, i, f, speed }
      if (!id.startsWith('16') || i < clip.length - 12) pool.push(sample)
      return sample
    })
  }
}
export function rig(mesh: SkinnedMesh) {
  return Object.fromEntries(mesh.skeleton.bones.map((b) => [b.name.slice(prefix.length), b])) as Record<
    string,
    Bone
  >
}
export function controller(mesh: SkinnedMesh, method: number) {
  const j = rig(mesh),
    locks = sides.map(() => new Vector3()),
    held = [false, false]
  const prior = mesh.skeleton.bones.map(() => new Quaternion())
  let frame = db.Idle[0],
    cursor = 0,
    age = 100,
    last: number[] = []
  function search(p: State) {
    const f = features(j, last, 60)
    const local = (x: number, z: number) => [x * cos(p.h) - z * sin(p.h), x * sin(p.h) + z * cos(p.h)]
    const [x, z] = local(p.v, p.w),
      [dx, dz] = local(p.dx, p.dz)
    f.push(0.4 * x, 0.4 * z)
    for (const t of [0.2, 0.5]) {
      const a = min(1, (t * 5) / max(0.1, hypot(dx - x, dz - z))),
        angle = clamp(wrap(p.face - p.h), t * 3)
      f.push(2 * t * (x + (dx - x) * a), 2 * t * (z + (dz - z) * a), sin(angle) * 1.4, cos(angle) * 1.4)
    }
    f.push(p.kick >= 0 ? 6 : 0, p.kick >= 0 ? p.kick / 9 : 0)
    let best = Infinity,
      pick = frame
    for (const b of pool) {
      let cost = b.id === frame.id && abs(b.i - cursor) < 4 ? 0 : age < 14 ? 4 : 1.6
      for (let k = 0; k < f.length && cost < best; k++) cost += (b.f[k] - f[k]) ** 2
      if (cost < best) {
        best = cost
        pick = b
      }
    }
    return pick
  }
  function select(p: State) {
    const turn = wrap(p.face - p.h),
      speed = hypot(p.dx, p.dz)
    if (p.kick >= 0) return db.Kick[min(71, p.kick)]
    if (
      frame.id.startsWith('16') &&
      cursor < db[frame.id].length - 2 &&
      age < 55 &&
      (speed === 0) === (frame.id === '16_08' || frame.id === '16_57')
    )
      return frame
    if (!speed && p.s > 1.4 && p.s < 3.3) return db[p.s > 3 ? '16_08' : '16_57'][0]
    if (abs(turn) > 0.35 && p.s > 1)
      return db[
        abs(turn) < 1
          ? turn > 0
            ? '16_37'
            : '16_40'
          : p.s > 2.6
            ? turn > 0
              ? '16_51'
              : '16_53'
            : turn > 0
              ? '16_42'
              : '16_43'
      ][0]
    const lateral = p.v * cos(p.h) - p.w * sin(p.h)
    const id =
      p.s < 0.15
        ? 'Idle'
        : abs(lateral) > 0.78 * p.s
          ? lateral > 0
            ? 'SideLeft'
            : 'SideRight'
          : p.s < 2
            ? 'Walk'
            : p.s < 4
              ? 'Jog'
              : 'Sprint'
    return id === frame.id
      ? frame
      : db[id][Math.floor((cursor / db[frame.id].length) * db[id].length) % db[id].length]
  }
  return (p: State, tick: number, ball: { x: number; y: number }) => {
    mesh.position.set(p.x, 0, p.z)
    mesh.rotation.y = p.h
    // Query in character space, before applying this frame's world transform.
    if (!tick) put(j, db.Idle[0].pose)
    j.Hips.updateMatrix()
    j.Hips.matrixWorld.copy(j.Hips.matrix)
    for (const child of j.Hips.children) child.updateMatrixWorld(true)

    const next = !tick
      ? frame
      : method === 1
        ? select(p)
        : tick % 6 === 0 || p.kick === 0
          ? search(p)
          : frame
    last = features(j, last, 60)
    const jump = next !== frame && (next.id !== frame.id || abs(next.i - cursor) > 5)
    if (jump) {
      cursor = next.i
      age = 0
    }
    const clip = db[next.id]
    frame = clip[Math.floor(cursor) % clip.length]
    const fraction = cursor % 1
    put(j, frame.pose, !tick ? 1 : min(1, (age + 1) / 8))
    if (fraction) put(j, clip[(frame.i + 1) % clip.length].pose, fraction * min(1, (age + 1) / 8))
    if (tick)
      mesh.skeleton.bones.forEach((b, i) => {
        const angle = prior[i].angleTo(b.quaternion)
        if (angle > 0.42) b.quaternion.slerp(prior[i], 1 - 0.42 / angle)
      })
    mesh.skeleton.bones.forEach((b, i) => prior[i].copy(b.quaternion))
    mesh.updateMatrixWorld(true)
    for (const [i, s] of sides.entries()) {
      const foot = j[s + 'Foot'],
        low = soleHeight(s, foot, j[s + 'ToeBase'])
      const v = new Vector3().setFromMatrixPosition(foot.matrixWorld)
      if (low < 0.026 && !held[i]) {
        locks[i].copy(v)
        held[i] = true
      }
      if (low > 0.046) held[i] = false
      const target = v.clone()
      if (held[i]) {
        const d = v.distanceTo(locks[i])
        if (d > 0.135) locks[i].lerp(v, 1 - 0.135 / d)
        target.lerp(locks[i], 0.95 * max(0, min(1, (0.046 - low) / 0.022)))
      }
      target.y = v.y - min(held[i] ? 0.008 : 0, low)
      // A low incoming pass can be cushioned using the current visible ball.
      // No impact time or future trajectory is passed to the controller.
      if (i === 1 && p.kick < 0 && p.s < 0.6) {
        const gap = hypot(ball.x - p.x, ball.y - p.z)
        const strength = max(0, min(1, (0.95 - gap) / 0.47))
        if (strength) {
          const aim = new Vector3(ball.x - 0.3 * sin(p.h), 0.104, ball.y - 0.3 * cos(p.h))
          const delta = aim.sub(target).clampLength(0, 0.22)
          target.addScaledVector(delta, strength)
        }
      }
      reach(j, s, target, 0, 0, 0)
    }

    cursor +=
      frame.speed > 0.25 && !frame.id.startsWith('16') ? max(0.55, min(1.42, p.s / frame.speed)) : 1
    if (cursor >= clip.length)
      cursor = frame.id.startsWith('16') || frame.id === 'Kick' ? clip.length - 1 : cursor % clip.length
    age++
    return frame.id
  }
}
