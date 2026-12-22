// Post-selection numerical diagnostic only. No new case, model or credit.
import { pathToFileURL } from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const load=f=>import(new URL(f+'.mjs',root))
const {record,hash}=await load('../transfer/observe')
const {select}=await load('../transfer/selection')
const {loadGroup}=await load('cohorts')
const {bodies,together}=await load('bodies')
const {markers}=await load('markers')
const {redact,markerReport}=await load('cuts')
const {reactive}=await load('branch')
const {subdivide}=await load('role')
const cases=loadGroup(process.env.D+'/data','fresh')
const output=[]
for(const c of cases) for(const p of c.passes) {
  const s=p.surface?.first,m=p.marker?.first
  if (s?.reason!=='entry'||(m?.player===s.player && m?.side===s.side)) continue
  assert(p.surface.pair)
  const t=await record(p.seed,p.variant,34,34)
  assert.equal(hash(t.audit),hash(c.audit))
  const x=redact(t,select(t).find(r=>r.release===p.release).q)
  const read=together({skin:bodies(x,{fixedActors:true,divisions:4,pad:2,depth:23,radius:Infinity}),
    fine:subdivide(markers(x))})
  const {measurement:{skin,fine},audit}=await reactive(x,read)
  const h=skin.first
  const speedChange=Math.hypot(...h.velocity.map((v,j)=>v-s.velocity[j]))
  const normalDeg=2*Math.asin(Math.hypot(...h.normal.map((v,j)=>v-s.normal[j]))*.5)*180/Math.PI
  const deltaUs=1e6*(h.time-s.time)
  const ok=h.player===s.player && h.side===s.side && h.reason===s.reason &&
    Math.abs(deltaUs)<.1 && normalDeg<.01 && speedChange<.05 && skin.pair.time===p.surface.pair.time
  const result={seed:p.seed,variant:p.variant,release:p.release,stock:p.stock,at:p.old,
    strict:p.strict,oldPair:p.surface.pair,oldMarker:markerReport(p.marker),fine:markerReport(fine),
    refined:skin,audit,speedChange,normalDeg,deltaUs,ok}
  output.push(result)
  console.log(p.seed,p.variant,p.release,p.strict,skin.deltaMs,h.player,h.side,h.region,
    'fine',fine.deltaMs,fine.first?.side,fine.minimum.gap,'material error us',deltaUs,'ok',ok)
}
assert.equal(output.length,2)
writeFileSync(process.env.D+'/results/discrepancy.json',JSON.stringify(output,null,2)+'\n',{flag:'wx'})
