import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {dependencies}=await import(new URL('../transfer/dependencies.mjs',d))
const {inspectPair}=await dependencies(()=>import(new URL('overlap.mjs',d)))
const {bodies,together}=await import(new URL('bodies.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const x=redact(t,examples(t)[0])
const saved=JSON.parse(readFileSync(process.env.D+'/results/paired.json'))[0]
const {measurement:{strict,conditional:r},audit}=await reactive(x,together({
  strict:bodies(x),conditional:bodies(x,{fixedActors:true,inspectPair})}))
assert.equal(x.actor,'away-6')
assert.equal(strict.first.time,x.release)
for(const key of ["pair","end"]) assert.deepEqual(JSON.parse(JSON.stringify(r[key])),saved.r[key])
for(const [key,v] of Object.entries(saved.r.first)) assert.deepEqual(r.first[key],v)
const full=JSON.parse(readFileSync(process.env.D+"/results/refine.json"))[0].r.first
assert.deepEqual(JSON.parse(JSON.stringify(r.first)),full)
assert.deepEqual(audit,saved.audit)
assert.equal(strict.first.time,r.pair.time)
const result={release:x.release,old:x.old,strict:{first:strict.first,intervals:strict.intervals},
  conditional:{pair:r.pair,first:r.first,end:r.end,intervals:r.intervals},audit}
console.log(x.actor,strict.outcome,strict.first.time,r.outcome,r.first.time,r.intervals,!!r.pair.intersection)
writeFileSync(process.env.M+'/baseline.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'})
