import test from 'node:test'
import assert from 'node:assert/strict'
import { quantize, cover, firstRisk, scale } from './cover.mjs'

// A closed box, including faces joining different heights. The two bodies
// are free to have different centres, sizes and direction of travel.
function box(x,y,z,r=.25) {
  const points=[]
  for(const c of [-r,r]) for(const b of [-r,r]) for(const a of [-r,r])
    points.push([x+a,y+b,z+c])
  return quantize(points)
}
const index=[0,1,2,1,3,2,4,6,5,5,6,7,0,4,1,1,4,5,2,3,6,3,7,6,0,2,4,2,6,4,1,5,3,3,5,7]
const fixed=box(0,0,0)
const run=(a,b,c=fixed,d=fixed)=>firstRisk(index,a,b,c,d)

test('a closed box inside another box cannot receive a separation certificate',()=>{
  const inside=box(0,0,0,.01)
  assert.equal(run(inside,inside).lo,0)
})
test('two clear keys hide a genuine through crossing',()=>{
  const a=box(-1,0,0), b=box(1,0,0)
  assert(cover(index,a,a,fixed,fixed).clear)
  assert(cover(index,b,b,fixed,fixed).clear)
  const r=run(a,b)
  assert(r.lo<=.25 && r.hi>=.25 && r.hi-r.lo<=2**-15)
})
test('tangency blocks, a 10 micrometre miss clears, and an uncertainty allowance can censor it',()=>{
  const a=box(-1,.5,0),b=box(1,.5,0)
  assert(run(a,b))
  const p=box(-1,.50001,0),q=box(1,.50001,0)
  assert.equal(run(p,q),null)
  assert(!cover(index,p,q,fixed,fixed,.000006).clear)
})
test('changing the origin, swapping the pair and halving a path preserve the first risk',()=>{
  const a=box(31,-13,7),b=box(33,-13,7),c=box(32,-13,7)
  const r=run(a,b,c,c)
  assert.deepEqual([r.lo,r.hi],[run(c,c,a,b).lo,run(c,c,a,b).hi])
  const half=run(a,c,c,c)
  assert(Math.abs(r.lo-half.lo/2)<=2**-15)
  assert(Math.abs(r.lo-.25)<=2**-15)
})
test('equal fast translation can need time subdivision with neither body touching',()=>{
  const a=box(-1,0,0),b=box(1,0,0), c=box(-.49,0,0),d=box(1.51,0,0)
  assert(!cover(index,a,b,c,d).clear)
  assert.equal(run(a,b,c,d),null)
})
test('out of domain or incomplete data cannot become a clearance',()=>{
  assert.throws(()=>quantize([[NaN,1,1]]))
  assert.throws(()=>quantize([[2**32/scale,1,1]]))
  assert.throws(()=>cover(index,fixed,fixed,fixed,quantize([[0,1,0]])))
})
