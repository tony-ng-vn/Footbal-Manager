import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recording } from '../skinned/recording.mjs'
import { modelForAudit } from '../skinned/mesh.mjs'
import { movement, motion } from '../feet/feet.mjs'
import { player } from '../skinned/replay.mjs'
import { errors, ground, leg, plants, topology } from './geometry.mjs'

const { data } = recording(process.env.FEET+'/traces.json.gz')
const poseFor = (model,run) => {
  const pose = player(model,motion.Right)
  return step=>pose(run,step)
}

for (const [side,run] of Object.entries(data.sides)) {
  const other = side==='Right' ? 'Left' : 'Right', i = side==='Right' ? 0 : 1
  test(side+' swing preserves the complete rolling stance on the opposite boot',()=>{
    const model = modelForAudit(), pose = poseFor(model,run)
    const { start,end } = plants(run.frames,i).find(p=>p.start<=91 && p.end>=92)
    const shape = topology(model.mesh,other), band = ground(shape.edges)
    let worst = 0
    for (let k=start;k<=end;k++) {
      const f = pose(k), err = errors(leg(model,other),f.boots[i])
      worst = Math.max(worst,err.toeMm,err.heelMm)
      band.sample(k,shape.skin())
    }
    const {covered,stats,low} = band.report()
    assert.equal(covered,end-start+1)
    assert.ok(low>=-.1)
    assert.ok(stats[3].distanceMm<5,'low material moves at least '+stats[3].distanceMm+' mm')
    assert.ok(worst<5,'marker error '+worst+' mm')
  })
}
