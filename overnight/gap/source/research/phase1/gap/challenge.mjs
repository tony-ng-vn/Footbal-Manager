import assert from 'node:assert/strict'
import { inputs, verify, check, length, subtract } from './inputs.mjs'
import { collect, closest, unit, dot, readRaw } from './geometry.mjs'
import { certify, camera } from './projection.mjs'

const data=inputs(), modified=Buffer.from(data.bytes['later/replays/focal.json'])
modified[modified.length-1]^=1
assert.throws(()=>verify('later/replays/focal.json',modified),/Changed evidence/)
const triangle=[[0,0,0],[1,0,0],[0,1,0]]
for (const [p,q] of [[[.2,.3,1],[.2,.3,0]],[[1,1,0],[.5,.5,0]],[[-1,-1,0],[0,0,0]]]) {
  check(length(subtract(closest(p,...triangle).point,q)),0)
}
check(length(subtract(closest([.5,.5,0],[0,0,0],[0,0,0],[1,0,0]).point,[.5,0,0])),0)
const d=await collect(true), {cases}=d.measurement
if (process.argv[2]) {
  const prior=readRaw(process.argv[2])
  assert.deepEqual(prior.measurement.cases.original,cases.original)
  assert.deepEqual(prior.states,d.states)
  assert.deepEqual(prior.ball,d.ball)
}
const a=cases.control
assert.equal(a.gait.player,'away-9')
assert.equal(a.gait.physical.side,'Left')
assert.equal(a.stock.physical.side,'Right')
assert(a.gait.physical.shoeGapMm>0 && a.stock.physical.shoeGapMm<0)
console.log('A one-byte change was rejected. Four nearest-point controls passed.')
for (const [mode,pose] of Object.entries(a)) console.log('Other receipt',pose.player,pose.time,
  mode,pose.physical.side,pose.physical.shoeGapMm,pose.physical.nonShoeGapMm,pose.appliedPoseSha256)
const result=certify(d,camera(d.measurement))
const n=cases.original.gait.physical.nearest.Right
const gap=subtract(n.point,n.ballPoint), wrong=unit(gap)
const along=1000*Math.sqrt(Math.max(0,dot(gap,gap)-dot(wrong,gap)**2))
assert(along<.0001)
console.log('Viewing along the separation would collapse it to',along,'mm.')
console.log(JSON.stringify(result,null,2))
