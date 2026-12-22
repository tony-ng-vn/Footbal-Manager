import {read,save,swap,digest,DT,H} from './probe.mjs'
import assert from 'node:assert/strict'
// Reproduce ONLY the two failed fresh tapes and show after-step states.
// Reuse the frozen sampler. Do not resample or edit its source.
const key='9855800'
const fail=JSON.parse(read('results.json')).squeeze.find(d=>d.model==='chosen'&&d.z===.124).overlapSteps
const chosen=new Set(fail.map(c=>digest(c)))
let code=read('squeeze.mjs')
code=swap(code,'for(const c of cases){','for(const c of cases.filter(c=>globalThis.want.has(digest(c)))){')
code=swap(code,'raw.push({model,c,groups:m.groups','raw.push({model,c,steps:m.steps,groups:m.groups')
code=swap(code,'  for(const z of [0,.06,.12,.124]){','  for(const z of [.124]){')
code=code.replaceAll("from './","from '"+new URL('.',import.meta.url).href)
globalThis.want=chosen
process.argv=[process.argv[0],process.argv[1],'overlap',key,'stock','chosen','minimal']
await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const original=JSON.parse(read('fresh-squeeze-raw.json'))
const replay=JSON.parse(read('overlap-squeeze-raw.json'))
assert.equal(replay.length,6)
const detail=[]
for(const {steps,...r} of replay){
  const earlier=original.find(s=>s.model===r.model&&digest(s.c)===digest(r.c))
  assert.equal(digest(earlier),digest(r))
  const data=steps.map(s=>({step:s.step,t:s.t,z:s.ball.position.z,dz:s.ball.velocity.z,loads:s.hits,overlap:Math.max(0,...s.near.map(([id,d])=>-d)),pressed:s.pressed}))
  const bad=data.filter(s=>s.overlap>.00200001)
  console.log(r.model,r.c.k,r.c.s,'above allowance',bad.map(s=>[s.step,s.t,s.z,s.overlap]),'last press',data.filter(s=>s.pressed).at(-1)?.t)
  detail.push({model:r.model,setup:r.c,hash:digest(r),bad,first15:data.slice(0,15)})
}
save('overlap-check.json',detail)
