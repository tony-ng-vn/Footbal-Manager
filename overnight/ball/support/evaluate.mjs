import assert from 'node:assert/strict'
import {load,live,read,save,digest,DT,traceTo,mag,minus,dot,v,D,H,BR,env,at,sources,url} from './probe.mjs'
import {meter} from './metrics.mjs'
import {separationObserver} from './release.mjs'
const [, , label,...names]=process.argv
const api=await load(['stock','r9',...names])
const ref=JSON.parse(read('first.json'))
const diag=JSON.parse(read('../r9-anchors-pinned.json'))
const cuts=[1158]
const n=Number(process.env.SAMPLES??64)
const all=[]
const targets=[[83167,221,5,'away-8'],[2201,213,2,'home-10']]
const fixtures=[]
for(const [seed,tick,substep,id] of targets) {
  let args
  const run=live(api,'stock','stock',0,(s,a)=>{if(s===tick*6+substep)args=structuredClone(a)},12,seed)
  assert.equal(run.sampleHash,diag.rows.find(r=>r.seed===seed).original.sampleHash)
  fixtures.push({seed,tick,substep,id,args})
}
for(const model of names){
  const {solve}=api.info[model]
  const fixed=fixtures.map(({seed,tick,substep,id,args})=>{
    const i=args[1].findIndex(p=>p.id===id)
    function single(zero) {
      const copy=structuredClone(args)
      if(zero)copy[3].end[i].swing=0
      const m=meter()
      const tr=m.observe(tick*6+substep,copy)
      traceTo(tr)
      const result=solve(...copy)
      tr.finish(result);traceTo()
      return {contacts:m.hits.map(h=>[h.id,h.u,h.kind,h.gap,h.closing]),ball:result.ball,spent:copy[3].spent.has(i)}
    }
    const hit=single(false),off=single(true)
    return {seed,tick,substep,id,input:digest(args),hit,off,same:digest(hit)===digest(off)}
  })
  const rows=[]
  for(const prefix of ['stock','r9']) for(const cut of cuts) {
    const m=meter(n),paths=separationObserver(m.observe,n)
    let input
    const run=live(api,prefix,model,cut,(step,a)=>{
      if(step===cut)input=digest(a)
      if(step>=cut&&step<1230)return paths.observe(step,a)
    },12)
    assert.equal(input,ref.starts[prefix+cut].fixed)
    const earlier=ref.rows.find(r=>r.cut===cut&&r.before===prefix&&r.after===model)
    if(earlier)assert.equal(run.sampleHash,earlier.sampleHash)
    const summary=m.summary()
    const episodes=paths.summary(summary.peak)
    const groups=m.groups.filter(g=>g.time>=summary.peak.start-1e-12&&g.time<summary.peak.start+.1-1e-12)
    const add=fn=>groups.reduce((a,g)=>a+fn(g),0)
    const window={...episodes.window,sumNs:add(g=>g.loads.reduce((x,h)=>x+h.magnitude,0)),W:add(g=>g.W),dK:add(g=>g.dK),dSpin:add(g=>g.dSpin),
      maxSpeed:Math.max(...groups.map(g=>g.outSpeed)),firstSpin:groups[0].spinIn,lastSpin:groups.at(-1).spinOut,
      firstSpeed:groups[0].inSpeed,lastSpeed:groups.at(-1).outSpeed}
    const row={prefix,model,input,preHash:run.preHash,hash:digest(m.groups),sampleHash:run.sampleHash,summary,episodes,window}
    const detail={...row,groups:m.groups,releases:m.releases,records:paths.records,jumps:paths.jumps}
    if(process.env.DETAIL!=='0')save(label+'-'+prefix+'-'+model+'.json',detail)
    rows.push(row)
  }
  const free=[]
  for(const [seed] of targets) {
    const m=meter(0)
    const run=live(api,model,model,0,(step,values)=>m.observe(step,values),12,seed)
    const baseline=diag.rows.find(r=>r.seed===seed)
    const hits=m.hits
    assert.equal(hits.length,run.hits.length)
    const counts={seed,hash:run.sampleHash,sameStock:run.sampleHash===baseline.original.sampleHash,samePrior:run.sampleHash===baseline.candidate.sampleHash,
      raw:hits.length,groups:m.groups.length,peak:run.peak,events:run.events.length,strikes:hits.filter(h=>h.kind==='strike').length,
      maxPowerMismatch:Math.max(0,...hits.filter(h=>h.kind==='strike').map(h=>Math.abs(h.mismatch))),
      maxTravelMismatch:Math.max(0,...hits.map(h=>h.mismatchVector)),passiveMismatch:hits.filter(h=>h.kind==='touch'&&h.mismatchVector>1e-8).length,
      gaps:hits.filter(h=>h.freshGap).map(h=>[h.step,h.id,h.gap]),reused:hits.filter(h=>h.reusedPower).length,
      high:hits.filter(h=>h.gap>1e-6&&!h.loadedClearance).length,maxExcess:Math.max(0,...m.groups.map(g=>g.balance)),
      separateSpeed:hits.filter(h=>h.swept<=0&&h.kind==='strike').map(h=>[h.step,h.id,h.swept,h.closing,h.mismatch])}
    free.push(counts)
    if(process.env.DETAIL!=='0')save(label+'-free-'+model+'-'+seed+'.json',{counts,groups:m.groups})
  }
  all.push({model,hash:digest(sources[model]),fixed,rows,free})
  console.log(model,'fixed',fixed.map(f=>[f.hit.contacts.length,f.same]),'bursts',rows.map(r=>[r.summary.peak.peak,r.summary.impulses,r.episodes.all.distinct,r.episodes.window.distinct,r.episodes.recoilResets,r.episodes.clearTime,r.episodes.continuousClear]),'free',free.map(f=>[f.raw,f.peak.peak,f.strikes,f.high,f.sameStock]))
}
save(label+'.json',all)
