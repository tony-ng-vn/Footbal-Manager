import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { PerspectiveCamera, SkinnedMesh, Vector3 } from 'three'
import { matchPlayers } from '../src/body/match.ts'
import { prefix } from '../src/body/rig.ts'

// Ignore the footprint solver to isolate the incoming anatomical stride.
test('the left stance travels against the body in either direction and survives seeking', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(readFileSync('public/motion/actions.bin')))
  Object.assign(globalThis, {
    document: { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) },
  })
  t.after(() => Reflect.deleteProperty(globalThis, 'document'))
  const cast = await matchPlayers(),
    camera = new PerspectiveCamera()
  for (const sign of [1, -1]) {
    const frames = Array.from({ length: 40 }, (_, tick) => ({
      tick,
      ball: { x: 30, y: 0, z: 0 },
      players: [
        {
          id: 'a',
          number: 2,
          team: 0 as const,
          keeper: false,
          x: sign * tick * 0.14,
          y: 0,
          facing: 0,
          speed: 2.8,
        },
      ],
    }))
    cast.prepare(frames, false)
    function pose(tick: number) {
      const p = frames[tick].players[0]
      cast.update(
        {
          ...frames[tick],
          boots: [{ phase: (tick - 25) * 0.4, x: p.x + 0.4, y: 0, swing: 0, plant: -1 }],
        },
        camera,
        800,
        true,
      )
      const mesh = cast.group.children[0] as SkinnedMesh
      const foot = mesh.skeleton.getBoneByName(prefix + 'LeftFoot')!
      return new Vector3().setFromMatrixPosition(foot.matrixWorld).x - p.x
    }
    const before = pose(24),
      after = pose(26)
    assert(sign * (after - before) < -0.1, 'loaded ankle should oppose travel ' + sign)
    assert(Math.abs(pose(24) - before) < 1e-6)
  }
})
