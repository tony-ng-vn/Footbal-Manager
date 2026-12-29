import assert from 'node:assert/strict'
import test from 'node:test'
import { DirectionalLight, Frustum, Matrix4, Sphere, Vector3 } from 'three'
import { cameraTrack } from '../src/eleven-view/camera.ts'
import { goalTrack, playerVisibility } from '../src/eleven-view/presentation.ts'
import { regulation } from '../src/eleven/formation.ts'
import type { Frame } from '../src/types.ts'

function still(x: number, y: number, length = 20): Frame[] {
  return Array.from({ length }, (_, tick) => ({ tick, players: [], ball: { x, y, z: 0 } }))
}

test('Touchline keeps a runner until both the rig and its shadow leave the shot', () => {
  const rig = new Sphere(new Vector3(0, .94, 0), 1.48)
  for (const side of [-1, 1]) {
    const sun = new DirectionalLight()
    sun.position.set(2 * side, 1, -1)
    const visibility = playerVisibility(sun)
    let shadowOnly = false
    for (const aspect of [1 / 6, 390 / 844, 1.6, 6]) {
      const camera = cameraTrack(still(0, 0), regulation, aspect, 'Touchline', 1)(0)
      const keep = visibility(camera)
      assert(keep)
      const view = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      let skipped = false
      for (let x = -40; x <= 40; x += .25) {
        const body = view.intersectsSphere(rig.clone().translate(new Vector3(x, 0, 0)))
        // Trace a ray from head height to the turf independently of the culling bound.
        const shadow = new Vector3(x, 1.7, 0).addScaledVector(sun.position, -1.7 / sun.position.y)
        const shadowInView = view.containsPoint(shadow)
        const retained = keep({ x, y: 0 }, rig)
        if (body || shadowInView) assert(retained, `lost runner or shadow at x=${x}, aspect=${aspect}, sun side=${side}`)
        shadowOnly ||= shadowInView && !body
        skipped ||= !retained
      }
      assert(skipped, 'The runner must also cross completely out of view')
    }
    assert(shadowOnly, 'Exercise an off-camera rig with a shadow still in view')
  }
})

test('behind goal follows the last attacking third through midfield and after a reverse seek', () => {
  const path = [0, -21, -.5, .5, -1, 24, 20, 1, -2, -25]
  const archive = { ballX: (tick: number) => path[tick] }
  const end = goalTrack(archive, regulation.length, path.length)
  assert.equal(end(1.25), -1)
  assert.equal(end(9), -1)
  assert.equal(end(6), 1)
  assert.equal(end(1.25), -1)
  assert.deepEqual(path.map((_, i) => end(i)), [1,-1,-1,-1,-1,1,1,1,1,-1])
})

test('tactical corners clear the score and timeline on landscape and portrait screens', () => {
  for (const [width, height] of [[1280, 800], [1440, 900], [390, 844]]) {
    const camera = cameraTrack(still(0, 0), regulation, width / height, 'Tactical', 1, new Set(), height)(0)
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const point = new Vector3(x * regulation.length / 2, .11, y * regulation.width / 2).project(camera)
      assert((1 - Math.abs(point.y)) * height / 2 >= 82)
      assert(Math.abs(point.x) < 1)
    }
  }
})

test('the camera keeps the finish in view until the recorded restart, even on a fractional tick', () => {
  for (const direction of [-1, 1]) {
    const x = direction * (regulation.length / 2 + .11)
    const end = still(x, 3), start = still(0, 0)
    for (const angle of ['Broadcast', 'Touchline', 'Behind goal'] as const) {
      const cut = end.length
      const shot = cameraTrack([...end, ...start], regulation, 1.6, angle, direction, new Set([cut]))
      for (const [track, time] of [[end, cut - .2], [start, cut]] as const) {
        const camera = shot(time)
        const { ball } = track[0]
        const p = new Vector3(ball.x, .11, ball.y).project(camera)
        assert(Math.max(Math.abs(p.x), Math.abs(p.y)) < .9, angle + ' loses the ball')
        const expected = cameraTrack(track, regulation, 1.6, angle, direction)(0)
        assert(camera.position.distanceTo(expected.position) < 1e-6, angle + ' anticipates a restart')
      }
    }
  }
})

test('a distant passing option leaving the composition does not jerk the broadcast camera', () => {
  const frames = still(0, 0)
  frames.forEach((frame, i) => frame.players.push({
    id: 'runner', team: 0, number: 9, keeper: false, x: i < 10 ? 21.99 : 22.01, y: 0, facing: 0,
  }))
  const shot = cameraTrack(frames, regulation, 1.6, 'Broadcast', 1)
  const prior = new Vector3(0, 0, 0).project(shot(9))
  const next = new Vector3(0, 0, 0).project(shot(10))
  assert(prior.distanceTo(next) * 640 < 1)
})

test('a wide delivery keeps the ball and both goalposts clear of the broadcast controls', () => {
  for (const aspect of [1.6, 4 / 3, .6]) {
    for (const side of [-1, 1]) for (const wing of [-1, 1]) {
      const goal = side * regulation.length / 2, post = regulation.goalWidth / 2
      for (const depth of [0, regulation.boxDepth]) {
        const x = goal - side * depth, y = wing * regulation.width / 2
        const camera = cameraTrack(still(x, y), regulation, aspect, 'Broadcast', side)(0)
        for (const [u, v] of [[x, y], [goal, -post], [goal, post]]) {
          const p = new Vector3(u, .11, v).project(camera)
          assert(Math.abs(p.y) < .8 && Math.abs(p.x) < .93,
            `ball at ${x},${y} leaves ${u},${v} outside the action area on ${aspect}`)
        }
      }
    }
  }
})

test('the bar stays below a keeper closing the angle even from a shallow position', () => {
  for (const side of [-1, 1]) for (const aspect of [.56, 1.6]) {
    const line = side * regulation.length / 2
    for (const range of [5, 16, 30]) for (const depth of [2, 4]) {
      const shot = cameraTrack(still(line - side * range, 0), regulation, aspect, 'Behind goal', side)(0)
      const bar = new Vector3(line, regulation.goalHeight + .11, 0).project(shot)
      const feet = new Vector3(line - side * depth, 0, 0).project(shot)
      const head = new Vector3(line - side * depth, 1.9, 0).project(shot)
      assert(feet.y > bar.y, 'the bar should not cut through the keeper')
      assert(feet.y > -.95 && head.y < .95, 'keep the player in the picture')
    }
  }
})
