import {source,load,dir,store} from './record.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {scan} from './support.mjs'
const {skin}=await source('body')
const {turf}=await load('research/phase1/feet/feet.mjs')
const {advance}=await load('src/physics/motion.ts')
const {DT}=await load('src/physics/types.ts')
const file=readFileSync(dir+'/../receipts/sole-scan-03.json')
assert.equal(createHash('sha256').update(file).digest('hex'),'f09dd5c30d491e224a045bdb364af223a3157b2eba37479cde2f13fad3ee41db')
const reference=JSON.parse(file)
function nearby(trial,h){
 const {frames,hits}=trial
 const at=ms=>{
  const time=h.time+ms*.001
  if(time<0||time>=2)return null
  if(ms===0)return skin(trial,h)
  const k=Math.floor(time/DT),fraction=time/DT-k
  const e=hits.find(x=>x.k===k&&x.fraction<=fraction)
  const incident=structuredClone(e?e.outgoing:frames[k].ball)
  advance(incident,turf,DT*(fraction-(e?.fraction??0)))
  return skin(trial,{k,fraction,incident,side:h.side})
 }
 return Object.fromEntries([-10,-5,-2,-1,0,1,2,5,10].map(ms=>[ms,at(ms)]))
}
const rows=[]
for (const bundle of ['examples','second','fresh']){
 const clips=gunzipSync(readFileSync(dir+'/replay/'+bundle+'.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x))
 for (const c of clips){
  const anchor=c.players[0].anchors
  const frames=c.frames.map(({ball,poses:[p]})=>({...p,ball,boots:p.boots.map(b=>({...b,plant:b.plant==null?undefined:anchor[b.plant]}))}))
  const trial={input:c.start,frames,hits:c.hits}
  for(const [n,h] of c.hits.slice(0,2).entries()){
   const checked=!c.invalid||c.invalid.time>h.time
   const result={name:c.name,event:n+1,side:h.side,time:h.time,checked,proxyMm:1000*h.gap,skinMm:nearby(trial,h),plant:scan(trial,h)}
   const r=result.plant
   assert.ok(Math.abs(result.skinMm[0]-(n?c.measure.check.secondSkinMm:c.measure.check.skinMm))<1e-7)
   if(c.name.includes('/reference/')&&c.name.endsWith('original')){
    const ref=reference.records[c.start.side]
    const orig=ref.sweeps.find(x=>x.factor===1)
    assert.ok(Math.abs(ref.step-h.k-h.fraction)<1e-7)
    assert.deepEqual([r.lo,r.hi],[ref.replica.start,ref.replica.end])
    assert.ok(Math.abs(r.fullMm-orig.summary[3].total)<1e-6)
    assert.ok(Math.abs(r.shoeMm-orig.summary.Infinity.total)<1e-6)
    for(const [j,z] of r.step.entries())assert.ok(Math.abs(z.mm-orig.steps[j][3][0])<1e-6)
   }
   rows.push(result)
   const fmt=x=>x===undefined?'-':x.toFixed(3)
   console.log(c.name,n+1,checked?'ok':'excluded','skin -2,0 ms',fmt(result.skinMm[-2]),fmt(result.skinMm[0]),'slip lower, pre hit post full whole shoe',...[r?.preMm,r?.hitMm,r?.postMm,r?.fullMm,r?.shoeMm].map(fmt))
  }
 }
}
store('material.json',rows)
console.log('Measured first or second events',rows.length,'both 120 Hz reference plants reproduced')
