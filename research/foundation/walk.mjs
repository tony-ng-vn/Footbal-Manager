// Compare the same person's forward cycle with a true backward take.
// No generated runtime asset. Every example retains original source timing.
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { Vector3 } from 'three'
import { inspect } from '../mocap/inspect.mjs'

const sources = [
  [
    '136.Weird-Walks/136_20.Normal-Walk.bvh',
    'd22483876ec8e816c1a715d5e3122be7ae699526bf124ef555052271f2092090',
  ],
  [
    '136.Weird-Walks/136_25.Normal-Walk-Backwards.bvh',
    'd6ba45c93a9202c2fce9b84a6c784f77f875a4097b6baed43b0f79f2ea2f8ad0',
  ],
  [
    '136.Weird-Walks/136_26.Normal-Walk-Backwards.bvh',
    'fad075b34a6023cdf18b1cc3eccaaff12cdc2b005c21d1b1e182246c9d9bcb90',
  ],
  [
    '141.General-Subject-Capture/141_19.Walk.bvh',
    'f17ae4fc2b9e5ff0ff69c3432bc7f1a13698e320f503d4ce86488d0ecd728dda',
  ],
  [
    '141.General-Subject-Capture/141_31.Walk-Backwards.bvh',
    'c389d4df19c8e3298898f67233f57a2bce7a97a2d5a9583369913ef4be1a1294',
  ],
]
const directory = 'artifacts/foundation/walk'
const up = new Vector3(0, 1, 0)
const landmarks = ['lFoot', 'rFoot', 'lShin', 'rShin', 'lHand', 'rHand']
const bins = 60

function extract(source) {
  // 136_25 exceeds the inspector subprocess stdout buffer. Populate its
  // standard cache with verified bytes before asking it to load them.
  const cache = directory + '/' + source[0].split('/')[1]
  if (!existsSync(cache)) {
    const url =
      'https://raw.githubusercontent.com/adventuring/mocap/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/'
    const bytes = execFileSync('curl', ['-fsSL', '--max-time', '30', url + source[0]], {
      maxBuffer: 4 * 1024 * 1024,
    })
    assert.equal(createHash('sha256').update(bytes).digest('hex'), source[1])
    mkdirSync(directory, { recursive: true })
    writeFileSync(cache, bytes)
  }
  inspect(source, directory, true)
  const id = source[0].split('/')[1].split('.')[0]
  const { joints, legLength, times } = JSON.parse(readFileSync(directory + '/' + id + '.json'))
  const at = (k, i) => new Vector3(...joints[k][i]).multiplyScalar(0.884 / legLength)
  const pelvis = (i) => at('lThigh', i).lerp(at('rThigh', i), 0.5)
  const samples = []
  // Moving frame with smoothed pelvic yaw, independent of travel direction.
  for (let i = 40; i < times.length - 12; i++) {
    const left = new Vector3()
    for (let j = i - 12; j <= i + 12; j++) left.add(at('lThigh', j).sub(at('rThigh', j)))
    left.setY(0).normalize()
    const front = left.clone().cross(up)
    const speed =
      pelvis(i + 12)
        .sub(pelvis(i - 12))
        .dot(front) /
      (times[i + 12] - times[i - 12])
    const pose = landmarks.map((k) => {
      const v = at(k, i).sub(pelvis(i))
      return new Vector3(v.dot(left), v.y, v.dot(front))
    })
    samples.push({ time: times[i], speed, pose, separation: pose[0].z - pose[1].z })
  }
  // One gait cycle between successive crossings in the same direction.
  const cuts = samples.flatMap((s, i) => (i && samples[i - 1].separation < 0 && s.separation >= 0 ? [i] : []))
  const cycles = []
  for (let n = 1; n < cuts.length; n++) {
    const a = cuts[n - 1],
      b = cuts[n],
      duration = samples[b].time - samples[a].time
    const speed = samples.slice(a, b).reduce((sum, s) => sum + s.speed, 0) / (b - a)
    const direction = source[0].includes('Backwards') ? -1 : 1
    if (duration < 0.65 || duration > 2 || speed * direction < 0.4) continue
    const pose = Array.from({ length: bins }, (_, t) => {
      const x = a + (t * (b - a)) / bins,
        i = Math.floor(x)
      return samples[i].pose.map((v, k) => v.clone().lerp(samples[i + 1].pose[k], x - i))
    })
    cycles.push({ duration, speed, pose })
  }
  assert(cycles.length > 0, id + ' has no consistent cycles')
  return { id, cycles }
}
// An optimistic length-conditioned variant. Assume the intended displacement
// and cycle duration are known. Test ankle paths only, never rescale bones.
function error(a, b, direction, scaleStride = false) {
  const ratio = Math.abs((a.speed * a.duration) / (b.speed * b.duration))
  let best
  for (let phase = 0; phase < bins; phase++) {
    const sums = [0, 0, 0]
    a.pose.forEach((p, t) =>
      p.forEach((v, k) => {
        const w = b.pose[(phase + direction * t + bins) % bins][k].clone()
        if (scaleStride && k < 2) w.z *= ratio
        sums[Math.floor(k / 2)] += v.distanceToSquared(w)
      }),
    )
    const rms = sums.map((e) => 100 * Math.sqrt(e / (bins * 2)))
    if (!best || rms[0] < best[0]) best = rms
  }
  return best
}
const mean = (a) => +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(3)
const [f, g, h, j, k] = sources.map(extract)
for (const { id, cycles } of [f, g, h, j, k])
  console.log(id, cycles.length, mean(cycles.map((c) => c.speed)), mean(cycles.map((c) => c.duration)))
for (const [target, reference] of [
  [g, f],
  [h, f],
  [k, j],
  [h, g],
  [k, g],
]) {
  for (const [direction, scale] of [
    [1, false],
    [-1, false],
    [-1, true],
  ]) {
    const scores = target.cycles.flatMap((a) => reference.cycles.map((b) => error(a, b, direction, scale)))
    console.log(
      target.id,
      reference.id,
      direction,
      scale ? 'scaled' : 'original',
      (scale ? [0] : [0, 1, 2]).map((k) => mean(scores.map((x) => x[k]))),
    )
  }
}
