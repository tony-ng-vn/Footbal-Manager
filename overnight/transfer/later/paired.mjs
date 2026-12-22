import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {dependencies}=await import(new URL('../transfer/dependencies.mjs',d))
const {inspectPair}=await dependencies(()=>import(new URL('overlap.mjs',d)))
const {bodies}=await import(new URL('bodies.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const previous=JSON.parse(readFileSync(process.env.D+'/results/surface.json'))
const rows=[]
for(const [i,q] of examples(t).entries()){
  const x=redact(t,q)
  const {measurement:r,audit}=await reactive(x,bodies(x,{fixedActors:true,inspectPair}))
  const h=r.first
  assert.equal((r.pair??h)?.time,previous[i].r.first?.time)
  console.log(x.actor,r.outcome,r.deltaMs,h?.player,h?.side,h?.region,h?.detail,
    h?.clearance?.closest.gapMm,h?.closing,r.pair?.distance,!!r.pair?.intersection,r.work.poses,r.work.planes)
  rows.push({actor:x.actor,r,audit})
}
writeFileSync(process.env.D+'/results/paired.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
