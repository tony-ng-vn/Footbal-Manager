// Cross-check the live comparisons against normal production imports, without any taps.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {hash} from 'node:crypto'
const {reference,match}=await import(pathToFileURL('src/eleven/match.ts'))
const get=name=>JSON.parse(readFileSync(new URL(name+'.json',import.meta.url),'utf8'))
const model=process.argv[2]
const digest=input=>hash('sha256',JSON.stringify(input,(_,v)=>v instanceof Set||v instanceof Map?[...v]:v))
for(const r of get('fresh-live').filter(v=>v.model===model)){
  const f=reference(r.seed)
  f.homeDirection=-1
  if(r.swap)f.teams.reverse()
  const data=[...match(f,{seconds:12})]
  assert.equal(digest(data),r.sampleHash)
  assert.equal(digest(data.flatMap(s=>s.events)),r.eventHash)
  console.log(model,r.seed,r.sampleHash)
}
const base=model==='chosen'?get('chosen-dev')[0]:get('height').find(r=>r.model===model)
for(const {seed,hash} of base.free) {
  const fresh=[...match(reference(seed),{seconds:12})]
  assert.equal(digest(fresh),hash)
  console.log(model,seed,hash)
}
