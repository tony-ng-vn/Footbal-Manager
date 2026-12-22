import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {hash}=await import(new URL('../transfer/observe.mjs',d))
const {markers}=await import(new URL('markers.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {difference,redact,markerReport}=await import(new URL('cuts.mjs',d))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const previous=JSON.parse(readFileSync(process.env.D+'/results/reaction.json'))
const rows=[]
for (const [i,q] of examples(t).entries()) {
  const x=redact(t,q)
  const fresh=await reactive(x,markers(x)), r=fresh.measurement
  assert.equal(hash(r),hash(previous[i].reactive))
  assert.equal(hash(fresh.audit),hash(previous[i].audit))
  const u=await reactive(x,markers(x),{unsplit:true}), c=u.measurement
  const delta=difference(r.head.end,c.head.end)
  const phase=[]
  for (const gait of [{offset:.25},{offset:.5},{offset:.75},{clock:'native'}]){
    const {measurement:v,audit}=await reactive(x,markers(x),{gait})
    phase.push({gait,...markerReport(v),audit})
  }
  const ms=r.first && c.first?c.deltaMs-r.deltaMs:null
  rows.push({player:x.actor,cut:hash(x),measurement:hash(r),split:markerReport(r),unsplit:markerReport(c),
    unsplitHead:c.head,delta,ms,phase})
  console.log(x.actor,JSON.stringify(delta),ms,phase.map(p=>p.outcome+' '+(p.ms??p.nearest).toFixed(4)).join(' | '))
}
writeFileSync(process.env.D+'/results/withheld.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
