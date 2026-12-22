import assert from 'node:assert/strict'
import {load,live,digest,DT,save,read} from './probe.mjs'
import {meter} from './metrics.mjs'
const [, ,label='paths', ...names]=process.argv
const variants=names.length?names:['stock','r9']
const api=await load([...variants,'stock','r9'])
const ref=JSON.parse(read('first.json'))
const rows=[]
for(const prefix of ['stock','r9'])for(const model of variants) {
  const m=meter(+process.env.SAMPLES||64)
  const cut=1158
  let input
  const run=live(api,prefix,model,cut,(step,args)=>{
    if(step===cut)input=digest(args)
    if(step>=cut&&step<1230)return m.observe(step,args)
  },12)
  assert.equal(input,ref.starts[prefix+cut].fixed)
  const earlier=ref.rows.find(r=>r.cut===cut&&r.before===prefix&&r.after===model)
  if(earlier)assert.equal(run.sampleHash,earlier.sampleHash)
  assert.equal(m.hits.length,run.hits.filter(h=>h.time>=cut*DT&&h.time<1230*DT).length)
  const summary=m.summary()
  const data={prefix,model,input,sampleHash:run.sampleHash,summary,groups:m.groups,releases:m.releases,steps:m.steps,supports:m.supports}
  save(label+'-'+prefix+'-'+model+'.json',data)
  const row={prefix,model,input,hash:digest(data.groups),...summary,other:m.hits.filter(h=>h.otherAlone).map(h=>[h.time,h.gap,h.otherAlone])}
  rows.push(row)
  console.log(prefix,model,JSON.stringify([row.impulses,row.episodes,row.strictEpisodes,row.notClosing,row.noCompression,row.freshGap,row.clearance,row.weak,row.maxBalance,row.maxFreeBalance,row.lastRelease,row.maxSlowMs,row.maxDuelMs,row.maxImpulseError,row.maxAngularError,row.endpointError,row.other]))
}
save(label+'.json',rows)
