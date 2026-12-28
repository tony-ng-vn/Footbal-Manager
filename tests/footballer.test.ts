import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSimplifier, simplify } from '../src/body/detail.ts'
import { geometry } from '../src/body/footballer.ts'
import { jointNames } from '../src/body/rig.ts'

// The tactical mesh goes through simplification before being bound. A dropped
// joint influence here can pull an entire cuff or boot to the origin.
test('both haircuts retain a weighted skin and metre scale at every detail level', async () => {
  const reduce = await loadSimplifier()
  for (const hair of ['Crop','Sweep'] as const) {
    const source = geometry(hair)
    for (const detail of ['close','middle','tactical'] as const) {
      const mesh = simplify(source,detail,reduce)
      const { position,skinIndex,skinWeight } = mesh.attributes
      mesh.computeBoundingBox()
      const box = mesh.boundingBox!
      assert(Math.abs(box.min.y)<.005 && Math.abs(box.max.y-1.8)<.025)
      for (let i=0;i<position.count;i++) {
        let total = 0
        for (let k=0;k<skinIndex.itemSize;k++) {
          assert(skinIndex.getComponent(i,k)<jointNames.length)
          total += skinWeight.getComponent(i,k)
        }
        assert(Math.abs(total-1)<1e-5)
      }
    }
  }
})
