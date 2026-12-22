import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {hash}=await import(new URL('../transfer/observe.mjs',d))
const {bodies,together}=await import(new URL('bodies.mjs',d))
const {markers}=await import(new URL('markers.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const previous=JSON.parse(readFileSync(process.env.D+'/results/reaction.json'))
const rows=[]
for(const [i,q] of examples(t).entries()) {
  const x=redact(t,q)
  const {measurement:{sphere,skin:r},audit}=await reactive(x,together({sphere:markers(x),skin:bodies(x)}))
  assert.equal(hash(sphere),hash(previous[i].reactive))
  const h=r.first
  console.log(x.actor,r.outcome,r.deltaMs,h?.player,h?.side,h?.region,h?.detail,h?.parts,
    h?.clearance?.closest.gapMm,h?.closing,r.intervals,r.broad,r.work.poses,r.work.planes)
  rows.push({actor:x.actor,r,audit})
}
writeFileSync(process.env.D+'/results/surface.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
