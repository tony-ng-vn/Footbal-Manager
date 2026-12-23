import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const {sampler}=await import(new URL('../mesh/skin.mjs',d))
const direct=sampler({verify:true})
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const x=redact(t,examples(t)[0])
let n=0
await reactive(x,{read(s,a,b) {
  for(const f of [s.lo,(s.lo+s.hi)/2,s.hi])for(let i=0;i<a.length;i++)direct.pose(a[i],b[i],f)
  return ++n===2
},result(){}})
assert(direct.stats.checked===22*6*direct.count && !direct.stats.maxDifference)
console.log(direct.stats)
