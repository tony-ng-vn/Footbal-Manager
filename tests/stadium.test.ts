import assert from 'node:assert/strict'
import test from 'node:test'
import { enclosed, layout } from '../src/match-view/bowl.ts'
import { fullPitch, smallPitch } from '../src/match-view/ground.ts'
import { paintMask } from '../src/turf-material.ts'

test('pitch markings keep red coverage through a partial last strip and offset pixel views', () => {
  const width = 3, height = 67
  const red = Uint8Array.from({ length: width * height }, (_, i) => i)
  const context = {
    getImageData(x: number, y: number, w: number, h: number) {
      assert.equal(x, 0)
      assert.equal(w, width)
      assert.ok(h <= 64 && y + h <= height)
      // Exercise both a word-aligned view and a misaligned last strip.
      const data = new Uint8ClampedArray(new ArrayBuffer(w * h * 4 + 8), y ? 1 : 4, w * h * 4)
      for (let i = 0; i < w * h; i++) data.set([red[y * w + i], 91, 25, 255], i * 4)
      return { data }
    },
  }
  const lines = { width, height, getContext: () => context } as unknown as HTMLCanvasElement
  const mask = paintMask(lines)
  assert.deepEqual(mask.image.data, red)
  assert.equal(mask.flipY, true)
})

test('the stands join all the way around the pitch and leave a view over the row in front', () => {
  const open = { ...enclosed(fullPitch), tiers:[{rows:12,depth:.78,rise:.49}], roof:undefined }
  for (const bowl of [layout(smallPitch), layout(fullPitch), layout(fullPitch,open)]) {
    const { bays, tiers, clearance, depth, roof } = bowl
    for (const [i,bay] of bays.entries()) {
      const next = bays[(i+1)%bays.length]
      for (const d of [0, ...tiers.map(t=>t.depthAtFront), depth, roof?.depth(1) ?? depth]) {
        const join = bay.point(1,d,0)
        assert.ok(join.distanceTo(next.point(0,d,0)) < 1e-8)
        const incoming = join.clone().sub(bay.point(.99999,d,0)).normalize()
        const outgoing = next.point(.00001,d,0).sub(join).normalize()
        assert.ok(incoming.dot(outgoing) > .99999)
      }
    }
    for (const t of tiers) {
      for (let i=1; i<t.rows; i++) {
        const distance = clearance+t.depthAtFront+t.setback+i*t.depth
        const eyes = t.height+i*t.rise+1.1
        assert.ok(eyes*(1-t.depth/distance) >= eyes-t.rise+bowl.design.sightline-1e-8)
      }
    }
  }
})
