import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const local = f=>import(pathToFileURL(process.env.L+'/'+f))
const { recording }=await local('recording.mjs')
const { audit }=await local('audit.mjs')
const { data }=recording(process.env.F+'/traces.json.gz')
const out=audit(data), errors=[]
writeFileSync(process.env.O+'/skin.json',JSON.stringify(out,null,2)+'\n')
for (const [side,run] of Object.entries(out)) {
  for(const [name,rows] of Object.entries(run)) {
    const c=data.sides[side].cases[name], {rig} = c.metrics
    const m=rows[0]
    const check=(a,b,field)=>{ if(a===null&&b===null)return; if (!(Math.abs(a-b)<1e-7) || (a===null)!==(b===null)) errors.push([side,name,field,a,b]) }
    check(m.physicsGapMm,c.metrics.gapMm,'gap')
    if(rig) {
      check(m.chordErrorMm,rig.markerErrorMm,'chord')
      check(m.velocityError,rig.velocityError,'velocity')
      check(m.interval.bestMm,rig.contactMm,'contact')
      check(m.span.bestMm,rig.spanMm,'span')
    }
    if(m.plant && c.hits.length) {
      check(m.plant.ms,c.metrics.plantMs,'plantMs')
      check(m.plant.toe.physicsTravelMm,c.metrics.toeMm,'toe travel')
      check(m.plant.heel.physicsTravelMm,c.metrics.heelMm,'heel travel')
    }
    console.log(side,name,...rows.map(x=>[x.step,x.posedErrorMm,x.surface.gapMm,x.interval.bestMm,x.span.bestMm,x.plant?.bestMm].map(n=>n?.toFixed(4)??'-').join(' ')))
  }
  console.log({support:run.reference[0].supportErrorMm, plant:run.reference[0].plant,exit:data.sides[side].cases.reference.metrics.exitBrake})
}
assert.deepEqual(errors,[])
