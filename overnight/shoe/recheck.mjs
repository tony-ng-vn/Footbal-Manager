// Supplemental verification for all the historical starts that were not
// already checked at four divisions. Use a non-nested three-way split.
// No input files, statuses, parameters or prior results are written back.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const load=p=>import(pathToFileURL(resolve('research/phase1',p)))
const {pairs}=await load('shoe/inputs.mjs')
const {measure}=await load('shoe/reference.mjs')
const {length,sub,angle}=await load('shoe/path.mjs')
const {build}=await load('shoe/bake.mjs')
const {selected}=await load('shoe/choice.mjs')
const {predict}=await load('shoe/collider.mjs')
const {motion}=await load('feet/feet.mjs')
const group=process.argv[2]
const rows=JSON.parse(gunzipSync(readFileSync(process.env.S+'/final/'+group+'.json.gz')))
const shoes=build(selected),out=[]
let n=0
for(const r of pairs([group])) {
 const row=rows[n++]
 assert.equal(r.name,row.name)
 const trial=predict(r,motion,shoes,selected)
 assert.equal(JSON.stringify(trial),JSON.stringify(row.trial))
 const {stats,...raw}=predict(r,motion,shoes,{...selected,box:false})
 const {stats:clear,...current}=trial
 assert.deepEqual(raw,current)
 const a=row.first
 if(row.verification.finer) {
  assert.ok(row.verification.confirmed)
  out.push({name:r.name,divisions:4,...row.verification.delta,checked:true,kind:a.kind})
  continue
 }
 const b=measure({...r,noRoot:true},{depth:22,pad:2,divisions:3}).first
 const delta=a.kind==='hit' && b.kind==='hit'?{
   timeUs:1e6*Math.abs(a.time-b.time),normalDeg:angle(a.normal,b.normal),
   materialMps:length(sub(a.velocity,b.velocity)),closingMps:Math.abs(a.closing-b.closing)
 }:null
 const checked=a.kind===b.kind && a.name===b.name && (!delta||
   delta.timeUs<.1 && delta.normalDeg<.01 && delta.materialMps<.05 && delta.closingMps<.05)
 out.push({name:r.name,divisions:3,checked,kind:a.kind,...delta,reference:b})
}
const summary={group,n,repeated:n,unaccelerated:n,nonNested:out.filter(v=>v.divisions===3).length,
  failures:out.filter(v=>!v.checked).map(v=>v.name)}
for(const k of ['timeUs','normalDeg','materialMps','closingMps']) summary[k]=Math.max(...out.map(v=>v[k]??0))
writeFileSync(process.argv[3],JSON.stringify({summary,out})+'\n',{flag:'wx'})
console.log(JSON.stringify(summary))
assert.equal(n,128)
assert.equal(summary.failures.length,0)
