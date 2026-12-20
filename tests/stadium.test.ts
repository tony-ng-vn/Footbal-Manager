import assert from 'node:assert/strict'
import test from 'node:test'
import { enclosed, layout } from '../src/match-view/bowl.ts'
import { fullPitch, smallPitch } from '../src/match-view/ground.ts'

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
