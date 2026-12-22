import assert from 'node:assert/strict'
import test from 'node:test'
import { embody, library, type Moves, type Passage } from '../src/body/natural.ts'
import { match, reference } from '../src/eleven/match.ts'
import { setContinuous } from '../src/small-match/continuous.ts'
import { createSkeleton, jointNames, rest } from '../src/body/rig.ts'

// A made-up walker is enough to test the assembly without the recordings.
function walker(): Moves {
  const width = 3 + 4 * jointNames.length, count = 240, data = new Float32Array(width * count)
  for (let f = 0; f < count; f++) {
    const a = f * width, swing = .45 * Math.sin(f / 60 * 2 * Math.PI)
    data[a + 1] = rest.Hips[1]; data[a + 2] = f / 60 * 1.6
    jointNames.forEach((k, j) => {
      const x = k === 'LeftUpLeg' ? -swing : k === 'RightUpLeg' ? swing : 0
      data[a + 3 + 4 * j] = Math.sin(x / 2); data[a + 6 + 4 * j] = Math.cos(x / 2)
    })
  }
  return { hz: 60, joints: jointNames, width, clips: [{ name: 'walk', start: 0, count }], data }
}
const lib = library(walker())
const path = Array.from({ length: 61 }, (_, i) => ({ x: i * .08, y: 0, facing: 0 }))
const passage: Passage = { hz: 20, path, ball: path.map(() => ({ x: 2.75, y: .1, z: 0 })),
  touches: [{ time: 1.5, x: 2.75, y: .1, height: .11, nx: 1, ny: 0, speed: 4, strike: false }] }

test('a body follows its path, meets the ball and repeats exactly', () => {
  const a = embody(lib, passage), b = embody(lib, passage)
  assert.deepEqual(a.data, b.data)
  assert.ok(a.data.every(Number.isFinite))
  for (let i = 0; i < a.count; i++) assert.ok(Math.hypot(a.data[i * a.width] - i / 60 * 1.6, a.data[i * a.width + 2]) < .2)
  const { joints } = createSkeleton(), at = 90 * a.width
  joints.Hips.position.fromArray(a.data, at)
  jointNames.forEach((k, j) => joints[k].quaternion.fromArray(a.data, at + 3 + 4 * j))
  joints.Hips.updateMatrixWorld(true)
  const side = a.feet[0] ? 'Right' : 'Left'
  const [x, , z] = joints[side + 'ToeBase'].matrixWorld.elements.slice(12, 15)
  assert.ok(Math.hypot(x - 2.75, z - .1) < .3)
})

test('continuous movement is deterministic and leaves the original untouched', () => {
  const play = () => { const out = []; for (const s of match(reference(7), { seconds: 20 })) out.push([s.frame.players, s.frame.ball]); return JSON.stringify(out) }
  const original = play()
  try {
    setContinuous(true)
    const a = play()
    assert.equal(a, play())
    assert.notEqual(a, original)
  } finally { setContinuous(false) }
  assert.equal(play(), original)
})
