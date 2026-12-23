import { AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three'
import { readMotion } from './movement.ts'
import { soleHeight } from './boots.ts'
import { createSkeleton, parents, prefix, sides } from './rig.ts'

interface Fit {
  clips: Record<string, number>
  scale: number
  hz: number
  segments: { name: string, axes: number[][], child?: string, offset?: number[] }[]
}

/** Frame-accurate inspection only. Retains the fitted root travel, unlike locomotion. */
export function parseRecordings(buffer: ArrayBuffer) {
  // research/mocap/inspector.py writes a length-prefixed JSON header then
  // fixed-point research poses in metres and radians, including the root.
  const { header, read: next } = readMotion<Fit>(buffer)
  const read = () => next() / header.scale

  const { joints } = createSkeleton()
  const corrections: Record<string, Quaternion> = {}
  for (const { name, child, offset } of header.segments) {
    if (child && offset) {
      corrections[name] = new Quaternion().setFromUnitVectors(
        joints[child].position.clone().normalize(), new Vector3().fromArray(offset).normalize())
    }
  }
  const segments = header.segments.map(({ name, axes }) => ({
    joint: joints[name],
    axes: axes.map(axis => new Vector3().fromArray(axis)),
    parent: corrections[parents[name]]?.clone().invert() ?? new Quaternion(),
    bind: corrections[name] ?? new Quaternion(),
  }))
  const turn = new Quaternion()
  const root = joints.Hips
  return Object.entries(header.clips).map(([name, count]) => {
    const times = Float32Array.from({ length: count }, (_, i) => i / header.hz)
    const positions = new Float32Array(count * 3)
    const rotations = [root, ...segments.map(s => s.joint)].map(joint =>
      ({ joint, values: new Float32Array(count * 4) }))
    for (let i = 0; i < count; i++) {
      const x = read(), clearance = read(), z = read()
      root.position.set(x, 0, z)
      root.quaternion.set(read(), read(), read(), read()).normalize()
      for (const { joint, axes, parent, bind } of segments) {
        // Local rotation = inverse parent rest correction × fitted hinges × this correction.
        const q = joint.quaternion.copy(parent)
        for (const axis of axes) q.multiply(turn.setFromAxisAngle(axis, read()))
        q.multiply(bind)
      }
      root.updateMatrixWorld()
      const low = Math.min(...sides.map(side =>
        soleHeight(side, joints[side+'Foot'], joints[side+'ToeBase'])))
      root.position.y = clearance - low
      root.position.toArray(positions, 3 * i)
      for (const { joint, values } of rotations) joint.quaternion.toArray(values, i * 4)
    }
    return new AnimationClip(name, -1, [
      new VectorKeyframeTrack(prefix + 'Hips.position', times, positions),
      ...rotations.map(({ joint, values }) => new QuaternionKeyframeTrack(joint.name + '.quaternion', times, values)),
    ])
  })
}

export async function loadRecordings() {
  const response = await fetch('/motion/recordings.bin')
  if (!response.ok) throw new Error('Could not load the research recordings')
  return parseRecordings(await response.arrayBuffer())
}
