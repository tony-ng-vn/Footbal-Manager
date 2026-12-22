import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {bodies,together}=await import(new URL('bodies.mjs',d))
const {markers}=await import(new URL('markers.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact,markerReport}=await import(new URL('cuts.mjs',d))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const previous=JSON.parse(readFileSync(process.env.D+'/results/paired.json'))
const rows=[], x=redact(t,examples(t)[0])
for(const opt of [{},{refined:true},{unsplit:true},{offset:.25},{offset:.5},{offset:.75},{clock:'native'}]){
  const cfg=opt.refined?{pad:2,depth:23,divisions:4,radius:Infinity}:{}
  const {measurement:{sphere,skin:r},audit}=await reactive(x,together({sphere:markers(x),
    skin:bodies(x,{...cfg,fixedActors:true})}),{unsplit:opt.unsplit,gait:opt})
  const h=r.first
  if (!rows.length) assert.equal(h.time,previous[0].r.first.time)
  console.log(JSON.stringify(opt),r.outcome,r.deltaMs,h?.side,h?.region,h?.joints,h?.swatches,
    h?.clearance?.closest.gapMm,h?.closing,r.work.poses,r.work.planes)
  rows.push({opt,actor:x.actor,r,audit,marker:markerReport(sphere)})
}
writeFileSync(process.env.D+'/results/refine.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
