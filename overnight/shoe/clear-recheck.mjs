// Audit all previously scored clear primary duels, in release order.
// Do not assign a label to vetoed or otherwise unresolved trials.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const lab=p=>import(pathToFileURL(resolve('research/phase1/shoe/'+p+'.mjs')))
const {fresh}=await lab('held')
const {measure}=await lab('reference')
const rows=JSON.parse(gunzipSync(readFileSync(process.env.S+'/final/fresh.json.gz')))
const out=[],failures=[]
let index=0,guard=false
for (const r of fresh()) {
  const used=process.cpuUsage()
  if(used.user+used.system>5400000) {guard=true;break}
  const row=rows[index++]
  assert.equal(r.name,row.name)
  if(row.first.kind!=='clear') continue
  const m=measure({...r,noRoot:true},{band:.030,divisions:2,pad:2,depth:22})
  let ok=m.first.kind==='clear'
  const checks=[]
  for(let i=0;i<2;i++) {
    const a=row.other[i], b=m.entries[i]
    const check={id:r.people[i].config.id,previous:a,current:b}
    if(a.nearMm!=null) {
      check.directMm=Math.min(...['Left','Right'].map(foot=>m.readers[i].surface(a.nearStep,foot).gapMm))
      if(!(check.directMm>0 && Math.abs(check.directMm-a.nearMm)<1e-5 && b.nearMm>0 &&
           Math.abs(b.nearMm-a.nearMm)<.011)) ok=false
    } else if(!(a.clearBeyondMm===30 && b.clearBeyondMm===30)) ok=false
    checks.push(check)
  }
  out.push({name:r.name,kind:m.first.kind,ok,checks})
  if(!ok) failures.push(r.name)
}
const measured=out.flatMap(x=>x.checks).filter(y=>y.directMm!=null)
const summary={available:rows.filter(r=>r.first.kind==='clear').length,checked:out.length,
   actors:out.length*2,nearActors:measured.length,minPositiveMm:Math.min(...measured.map(v=>v.directMm)),
   maxChangeMm:Math.max(...measured.map(v=>Math.abs(v.current.nearMm-v.previous.nearMm))),
   guard,failures}
writeFileSync(process.argv[2],JSON.stringify({summary,out})+'\n',{flag:'wx'})
console.log(JSON.stringify(summary))
assert.equal(failures.length,0)
