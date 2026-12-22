// Post-selection audit. No data in this file enters the study or its candidate.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const load=p=>import(pathToFileURL(resolve(p)))
const lab=p=>load('research/phase1/shoe/'+p+'.mjs')
const {transfer}=await lab('held')
const {measure}=await lab('reference')
const {angle,length,sub}=await lab('path')
const {ready,simplify}=await load('src/body/detail.ts')
const {geometry}=await load('src/body/footballer.ts')
const {predict}=await lab('collider')
const {selected}=await lab('choice')
const {build}=await lab('bake')
const {motion}=await load('research/phase1/feet/feet.mjs')
const source=name=>JSON.parse(gunzipSync(readFileSync(process.env.S+'/final/'+name+'.json.gz')))
const near=source('transfer'),middle=source('middle')
await ready
const original=geometry('Sweep'), lower=simplify(original,'middle')
assert.notEqual(original,lower)
const shoes=build(selected)
const out=[], failures=[]
let i=0
for(const r of transfer()) {
  const p=predict(r,motion,shoes,{...selected,box:false})
  const {stats,...event}=p
  const item={name:r.name}
  for(const [label,row] of [['near',near[i]],['middle',middle[i]]]) {
    assert.equal(r.name,row.name)
    const {stats:priorStats,...prior}=row.trial
    assert.deepEqual(event,prior)
    const opts={depth:22,pad:2,divisions:3}
    if(label==='middle') opts.geometry=lower
    const a=row.first
    const m=measure({...r,noRoot:true},opts)
    const b=m.first
    const log={before:a.kind,after:b.kind,first:b.name,step:b.step}
    let ok=a.kind===b.kind && a.name===b.name && a.reason===b.reason
    if(a.kind==='hit' && b.kind==='hit') {
      const d=Object.assign(log,{
        timeUs:1e6*Math.abs(a.time-b.time),
        normalDeg:angle(a.normal,b.normal),
        materialMps:length(sub(a.velocity,b.velocity)),
        closingMps:Math.abs(a.closing-b.closing)
      })
      ok=ok && d.timeUs<.1 && d.normalDeg<.01 && d.materialMps<.05 && d.closingMps<.05
      if(p.kind==='hit') {
        const impact=m.readers[0].surface(p.step,p.name.split('/')[1])
        log.proposalGapMm=impact.gapMm
        log.proposalNormalDeg=angle(p.normal,b.normal)
        ok=ok && Math.abs(impact.gapMm-row.result.surfaceMm)<1e-6
      }
    }
    if(a.kind==='clear') {
      const closest=row.other.find(x=>x.nearMm!=null)
      if(closest) {
        const ref=m.readers[0]
        const direct=['Left','Right'].map(s=>ref.surface(closest.nearStep,s).gapMm)
        const minimum=ref.scan(r.until,{...opts,band:.03})
        Object.assign(log,{savedMm:closest.nearMm,checkedMm:minimum.nearMm,directMm:Math.min(...direct)})
        ok=ok && minimum.kind==='clear' && minimum.nearMm>0 && log.directMm>0 &&
          Math.abs(log.savedMm-log.checkedMm)<.011 && Math.abs(log.savedMm-log.directMm)<1e-5
      }
    }
    item[label]={...log,ok}
    if(!ok) failures.push({name:r.name,label,log})
  }
  out.push(item)
  i++
}
const summary={n:i,failures,unaccelerated:i}
for(const label of ['near','middle']) {
  const data=out.map(x=>x[label])
  const checked=data.filter(d=>d.savedMm!=null)
  const max=k=>Math.max(...data.map(d=>d[k]??0))
  summary[label]={maxTimeUs:max('timeUs'),maxNormalDeg:max('normalDeg'),
    maxMaterialMps:max('materialMps'),maxClosingMps:max('closingMps'),
    missedBand:checked.length,closestPositiveMm:Math.min(...checked.map(d=>d.directMm)),
    overTwo:out.filter(x=>Math.abs(x[label].proposalGapMm)>2).map(x=>x.name)}
}
writeFileSync(process.argv[2],JSON.stringify({summary,out})+'\n',{flag:'wx'})
console.log(JSON.stringify(summary))
assert.equal(i,100)
assert.equal(failures.length,0)
