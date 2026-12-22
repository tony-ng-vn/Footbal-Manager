// Use the recorded incident states directly. Compare every component across both real ground histories.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {hash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const {O,R}=process.env
const {advance}=await import(pathToFileURL('src/small-match/turf.ts'))
const {DT}=await import(pathToFileURL('src/physics/types.ts'))
const reference=JSON.parse(readFileSync(R+'/speed-between.json')).results
const results=[]
for(const ref of reference.filter(x=>x.list.length)){
 const raw=readFileSync(R+'/speed-'+ref.version+'-'+ref.seed+'.json')
 assert.equal(hash('sha256',raw),ref.source)
 const rows=JSON.parse(raw).observed
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i]
  if(a.step!==b.step||!a.impulses.some(s=>s.strike)||!b.impulses.some(s=>s.strike))continue
  const post=structuredClone(a.raw)
  for(const k of ['velocity','spin'])for(const axis of 'xyz')post[k][axis]=Math.fround(post[k][axis])
  const out=structuredClone(post)
  const h=(b.dt-a.dt)*DT
  const bounced=advance(out,{surface:'dry',wind:{x:0,y:0,z:0}},h)
  out.spin.z=Math.fround(out.spin.z)
  const error=Math.max(...['velocity','position','spin'].flatMap(k=>[...'xyz'].map(j=>Math.abs(out[k][j]-b.incident[k][j]))))
  assert(error<1e-9)
  results.push({seed:ref.seed,version:ref.version,sha:ref.source,step:a.step,h,post,out,next:b.incident,error,bounced})
 }
}
assert.equal(results.length,2)
console.log(results.map(x=>[x.seed,x.h,x.error,x.bounced]))
writeFileSync(O+'/bridge.json',JSON.stringify(results,null,2))
