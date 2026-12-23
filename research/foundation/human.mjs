// CMU subject 11 is independent of the fitted 10_01 runtime clip.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { createSkeleton, jointNames as names, prefix, sides } from '../../src/body/rig.ts'
import { parseRecordings } from '../../src/body/recordings.ts'
import { soleHeight } from '../../src/body/boots.ts'

const hz = 120
const source = '11_01'
const bytes = new Uint8Array(readFileSync('public/motion/recordings.bin'))
const clip = parseRecordings(bytes.buffer).find((c) => c.name === source)
const { joints } = createSkeleton()
const root = joints.Hips
const path = clip.tracks[0].values
const yaw = new Quaternion().setFromAxisAngle(
  new Vector3(0, 1, 0),
  Math.atan2(path.at(-1) - path[2], path.at(-3) - path[0]),
)
const frames = Array.from(clip.tracks[0].times, (t, i) => {
  assert(Math.abs(t - i / hz) < 1e-5)
  root.position.fromArray(path, 3 * i).applyQuaternion(yaw)
  for (const track of clip.tracks.slice(1)) {
    const bone = joints[track.name.split('.')[0].slice(prefix.length)]
    bone.quaternion.fromArray(track.values, 4 * i).normalize()
  }
  root.quaternion.premultiply(yaw)
  root.updateMatrixWorld()
  const forward = new Vector3(0, 0, 1).applyQuaternion(root.quaternion)
  const facing = Math.atan2(forward.z, forward.x)
  const points = names.map((k) => joints[k].getWorldPosition(new Vector3()).toArray())
  const q = names.map((k) => joints[k].quaternion.toArray())
  const low = sides.map((s) => soleHeight(s, joints[s + 'Foot'], joints[s + 'ToeBase']))
  assert(points.flat().every(Number.isFinite))
  return { x: root.position.x, y: root.position.z, facing, points, q, low }
})
writeFileSync('artifacts/foundation/human.json', JSON.stringify({ source, hz, names, frames }))
for (const side of sides) {
  const j = names.indexOf(side + 'ToeBase')
  const speeds = frames.map((f, i) =>
    i ? hz * Math.hypot(...f.points[j].map((x, k) => x - frames[i - 1].points[j][k])) : 0,
  )
  const peak = Math.max(...speeds)
  const idx = speeds.indexOf(peak)
  console.log(side, peak, idx, idx / hz, frames[idx].points[j], frames[idx].low)
}
for (let i = 0; i < frames.length; i += 30) {
  const { x, y, facing, low } = frames[i]
  console.log(i / hz, ...[x, y, facing, ...low].map((v) => v.toFixed(2)))
}
