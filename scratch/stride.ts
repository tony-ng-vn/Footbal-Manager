import { Vector3 as V, Quaternion as Q } from 'three'
import { createSkeleton, jointNames } from './actor/rig.ts'
const { sin, cos, hypot, PI, min, max } = Math
const up = new V(0, 1, 0)
const ease = (x: number) => {
  x = min(1, max(0, x))
  return x * x * (3 - 2 * x)
}
type Pose = { points: number[][]; q: number[][] }
type Motor = {
  memory: WebAssembly.Memory
  advance: (p: number, n: number) => number
  contact: (p: number, n: number) => number
}
export async function trial(wasm: ArrayBuffer, actions: ArrayBuffer, human: Pose[], which: number) {
  const { instance } = await WebAssembly.instantiate(wasm, {})
  const m = instance.exports as unknown as Motor
  const ptr = m.memory.grow(1) * 65536
  const a = new Float64Array(m.memory.buffer, ptr, 64)
  a[7] = -1
  a[28] = -1
  a[10] = [-12, 5, 10.6][which]
  a[12] = [0, -2.5, -4.6][which]
  a.set([0, 0.09, -0.105, 0, 0.09, 0.105, 0, 0.105], 16)
  const n = new DataView(actions).getUint32(0, true)
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(actions, 4, n)))
  const width = 3 + 4 * 22 + 26
  let offset = 4 + n
  const data = new DataView(actions)
  const clips: Record<string, Q[][]> = {}
  for (const name of Object.keys(meta.clips)) {
    const count = meta.clips[name].count
    clips[name] = Array.from({ length: count }, (_, k) =>
      jointNames.map((_, j) =>
        new Q()
          .fromArray(
            Array.from(
              { length: 4 },
              (_, i) => data.getInt16(offset + 2 * (k * width + 3 + j * 4 + i), true) / meta.scale,
            ),
          )
          .normalize(),
      ),
    )
    offset += 2 * width * count
  }
  function sample(name: string, phase: number, j: number) {
    const rows = clips[name],
      k = (phase % 1) * (rows.length - 1),
      lo = Math.floor(k)
    return rows[lo][j].clone().slerp(rows[lo + 1][j], k - lo)
  }
  const { joints } = createSkeleton(),
    root = joints.Hips
  const frames = [],
    events = []
  let first = -1,
    spot = 0
  for (let tick = 0; tick < 600; tick++) {
    const t = tick / 120
    if (tick % 6 === 0) {
      let x = 0,
        z = 0,
        h = 0,
        power = 0
      if (which === 0 && t > 0.3) {
        x = 4
        if (t > 2.3) {
          x = 3
          z = 6
          h = PI * 0.55
        }
      }
      if (which === 1) {
        h = first < 0 ? 0 : min(1.15, 2 * (t - first))
        x = a[10] - 0.4 * cos(h)
        z = a[11] - 0.4 * sin(h)
        if (first >= 0 && hypot(a[10] - a[0], a[11] - a[1]) < 0.95) power = 2
      }
      if (which === 2 && t > 1.45) {
        x = first < 0 ? a[10] - 0.38 : spot + 0.5
        power = first < 0 ? 10 : 0
      }
      a.set([x, z, h, power, which === 1 && first < 0 ? 1 : 0], 32)
    }
    if (!m.advance(ptr, 64)) throw Error('motor')
    const v = hypot(a[2], a[3]),
      phase = (a[6] + (a[7] > 0 ? 1 : 0)) * 0.5
    const yaw = new Q().setFromAxisAngle(up, PI / 2 - a[4]),
      h = a[4]
    const k = a[28] < 0 ? 0 : Math.round(350 + a[28] * 120)
    const kick = ease((k - 350) / 16) * ease((478 - k) / 48)
    const take = human[min(k, human.length - 1)]
    const active = ease(a[26])
    for (const [j, name] of jointNames.entries()) {
      const q = sample('Idle', t / 4, j).slerp(
        sample('Walk', phase, j)
          .slerp(sample('Jog', phase, j), ease((v - 1.2) / 1.7))
          .slerp(sample('Sprint', phase, j), ease((v - 3.1) / 2)),
        active,
      )
      if (!j) q.premultiply(yaw)
      if (kick) q.slerp(new Q().fromArray(take.q[j]), kick)
      joints[name].quaternion.copy(q)
    }
    const lean = (a[8] * cos(h) + a[9] * sin(h)) * 0.026 * (1 - kick)
    root.rotateX(0.4 * lean)
    joints.Spine1.rotateX(0.6 * lean)
    joints.Spine.rotateZ((a[9] * cos(h) - a[8] * sin(h)) * 0.02 * (1 - kick))
    const height = 0.899 - active * (0.054 + 0.031 * cos(2 * PI * a[6]))
    root.position.set(a[0], height + (take.points[0][1] - height) * kick, a[1] - 0.36 * kick)
    root.updateMatrixWorld(true)
    const targets = [new V().fromArray(a, 16), new V().fromArray(a, 19)]
    const dirs = [new Q(), new Q()]
    for (const [j, side] of ['Left', 'Right'].entries()) {
      const ankle = joints[side + 'Foot']
      const f = targets[j]
      dirs[j].copy(yaw).slerp(ankle.getWorldQuaternion(new Q()), kick)
      f.lerp(ankle.getWorldPosition(new V()), kick)
      if (!kick) {
        const hip = joints[side + 'UpLeg'].getWorldPosition(new V())
        const r = hypot(f.x - hip.x, f.z - hip.z)
        root.position.y -= max(0, min(0.075, hip.y - f.y - Math.sqrt(max(0.25, 0.826 ** 2 - r * r))))
        root.updateMatrixWorld(true)
      }
    }
    for (const [j, side] of ['Left', 'Right'].entries()) {
      const thigh = joints[side + 'UpLeg'],
        shin = joints[side + 'Leg'],
        ankle = joints[side + 'Foot']
      const origin = thigh.getWorldPosition(new V()),
        delta = targets[j].clone().sub(origin)
      const d = min(0.829, max(0.1, delta.length())),
        axis = delta.normalize()
      const pole = new V(cos(h), 0, sin(h))
        .addScaledVector(axis, -axis.dot(new V(cos(h), 0, sin(h))))
        .normalize()
      const top = shin.position.length(),
        bottom = ankle.position.length(),
        along = (top * top - bottom * bottom + d * d) / (2 * d)
      const bend = axis
        .clone()
        .multiplyScalar(along)
        .addScaledVector(pole, Math.sqrt(max(0, top * top - along * along)))
      const rot = (rest: V, goal: V) =>
        new Q()
          .setFromUnitVectors(rest.clone().normalize().applyQuaternion(yaw), goal.clone().normalize())
          .multiply(yaw)
      const upper = rot(shin.position, bend),
        lower = rot(ankle.position, axis.clone().multiplyScalar(d).sub(bend))
      const original = [thigh, shin, ankle].map((b) => b.quaternion.clone())
      thigh.quaternion.copy(root.quaternion).invert().multiply(upper)
      shin.quaternion.copy(upper).invert().multiply(lower)
      ankle.quaternion.copy(lower).invert().multiply(dirs[j])
      if (kick) [thigh, shin, ankle].forEach((b, i) => b.quaternion.slerp(original[i], kick))
      root.updateMatrixWorld(true)
      a.set(ankle.localToWorld(new V(0, -0.015, 0.102)).toArray(), 40 + j * 3)
    }
    if (!tick) a.set(a.slice(40, 46), 46)
    const hits = a[14]
    if (!m.contact(ptr, 64)) throw Error('contact')
    if (a[14] > hits) {
      if (first < 0) {
        first = t
        spot = a[10]
      }
      events.push([t, a[10], a[11], a[12], a[13], k])
    }
    if (tick % 4 === 0)
      frames.push({
        points: jointNames.map((n) => joints[n].getWorldPosition(new V()).toArray()),
        q: jointNames.map((n) => joints[n].quaternion.toArray()),
        ball: [a[10], 0.11, a[11]],
        plant: a[29],
        k,
      })
  }
  return { frames, events }
}
