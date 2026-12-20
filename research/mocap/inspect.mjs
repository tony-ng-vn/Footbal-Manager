// Run from the repository root. Only the first run needs network access.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { AnimationMixer, LoopOnce, Vector3 } from 'three'
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js'

const base = 'https://raw.githubusercontent.com/adventuring/mocap/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/'
const clips = [
  ['83.steps/83_66.short-sidestep-to-right.bvh', '9206f080ef036ba58295d5a6581ddb2b1aa6f6e3106c587fcd582c4dcf76e9a2'],
  ['83.steps/83_55.medium-sidestep-to-right.bvh', 'fffccc6c386010073f5cc8a7e7d6ef72d42b3ce4f791917a4a9c9da083671bcd'],
  ['10.kick-soccer-ball/10_01.soccer-kick-ball.bvh', '195d3ab20a3f2bf8315d832301f9989a73b2d06cc834e636c29a442cbdc786f0'],
  ['11.kick-soccer-ball/11_01.soccer-kick-ball.bvh', '27a35ec189870c7b6d2439b426d405df176780a45293bd7900aefd097f3cbfeb'],
]

function load(path, digest, directory) {
  const cache = directory + '/' + path.split('/').pop()
  const cached = existsSync(cache)
  const bytes = cached ? readFileSync(cache) : execFileSync('curl', [
    '-fsSL', '--proto', '=https', '--max-time', '45', base + path,
  ], { maxBuffer: 2 ** 21 })
  assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, path)
  if (!cached) writeFileSync(cache, bytes)
  return new BVHLoader().parse(bytes.toString('utf8'))
}

export function inspect([path, digest], directory, exportMarkers) {
  mkdirSync(directory, { recursive: true })
  const { skeleton, clip } = load(path, digest, directory)
  const root = skeleton.bones[0]
  const times = clip.tracks[0].times
  const mixer = new AnimationMixer(root)
  const action = mixer.clipAction(clip).setLoop(LoopOnce, 1)
  action.clampWhenFinished = true
  action.play()
  const legs = ['l', 'r'].map(side => {
    const foot = skeleton.getBoneByName(side + 'Foot')
    const length = foot.position.length() + skeleton.getBoneByName(side + 'Shin').position.length()
    assert.ok(Number.isFinite(length) && length > 0)
    return { foot, length, points: [] }
  })
  // CMU's foot endpoints are toe proxies, not independently tracked toes.
  const landmarks = new Map()
  if (exportMarkers) {
    for (const bone of skeleton.bones) {
      if (bone.name !== 'ENDSITE') landmarks.set(bone, bone.name)
    }
    for (const { foot } of legs) landmarks.set(foot.children[0], foot.name[0] + 'Toe')
  }
  const joints = Object.fromEntries([...landmarks.values()].map(name => [name, []]))
  for (const [i, t] of times.entries()) {
    mixer.update(i ? t - times[i - 1] : 0)
    root.updateMatrixWorld(true)
    for (const bone of skeleton.bones) {
      assert.ok(bone.matrixWorld.elements.every(Number.isFinite), path + ' frame ' + i + ' ' + bone.name)
    }
    for (const [bone, name] of landmarks) joints[name].push(bone.matrixWorld.elements.slice(12, 15))
    for (const leg of legs) leg.points.push(new Vector3().setFromMatrixPosition(leg.foot.matrixWorld))
  }
  if (landmarks.size) {
    const id = path.split('/').pop().split('.')[0]
    const legLength = (legs[0].length + legs[1].length) / 2
    const data = { id, times: Array.from(times), joints, legLength, up: 'Y' }
    writeFileSync(`${directory}/${id}.json`, JSON.stringify(data))
  }

  // Skip 250 ms of reference pose and startup blend. Peak world ankle speed over ~50 ms
  // includes root travel. It does not identify ground or ball contact.
  const first = Math.ceil(0.25 / times[1])
  const span = Math.round(0.05 / times[1])
  const result = { clip: path.split('/').pop(), frames: times.length, seconds: +clip.duration.toFixed(3) }
  for (const { foot, length, points } of legs) {
    let peak = 0, time = 0
    for (let i = first; i + span < times.length; i++) {
      const end = i + span
      const speed = points[i].distanceTo(points[end]) / length / (times[end] - times[i])
      if (speed > peak) {
        peak = speed
        time = (times[end] + times[i]) / 2
      }
    }
    assert.ok(peak > 0 && Number.isFinite(peak), path + ' ' + foot.name)
    result[foot.name] = { peakLegLengthsPerSecond: +peak.toFixed(3), midpointSeconds: +time.toFixed(3) }
  }
  return result
}

if (import.meta.main) {
  const results = clips.map(clip => inspect(clip, 'artifacts/mocap', process.argv.includes('--export')))
  console.log(JSON.stringify(results, null, 2))
}
