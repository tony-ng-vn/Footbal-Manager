import {separationObserver as spatial} from './release3d.mjs'
// Replay both prefixes from their original live motor histories. Independently
// score the stored 1158/1160 one-step states, which no longer depend on a prefix.
import {load,live,save,read,digest,pin,at,DT,vecAt,v,minus,scale,mag} from './probe.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import {play,saveRaw} from './controls.mjs'
import {separationObserver} from './release.mjs'
import assert from 'node:assert/strict'
const [,,label,...names]=process.argv
const api=await load(['stock','r9',...names])
const starts=JSON.parse(read('../support/burst-starts.json')),ref=JSON.parse(read('../support/first.json'))
assert.equal(starts.pin,pin)
const decode=a=>{const x=structuredClone(a);x[3].ankles=new Map(x[3].ankles);x[3].spent=new Set(x[3].spent);for(let i=5;i<x.length;i++)if(x[i]===null)x[i]=undefined;return x}
const fixed=[],windows=[],raw=[]
for(const s of starts.saved.filter(x=>[1158,1160,1176].includes(x.step))){
 for(const name of names){
  const args=decode(s.inputs),m=trialMeter(16)
  assert.equal(digest(args),s.inputHash)
  const {out,tr}=play(api.info[name],args,s.step,m)
  const hash=digest(out),original=s.results[name==='flat'?'chosen':name]
  if(original)assert.equal(hash,original.hash)
  const summary=m.summary(),row={name,step:s.step,prefix:s.source,inputHash:s.inputHash,hash,sameStock:hash===s.results.stock.hash,...summary,events:m.loads.map(h=>[h.id,h.kind,h.u,h.gap,h.prior,h.simultaneous,h.actual,h.afterOther,h.Jn])}
  fixed.push(row);raw.push({mode:'isolated',row,groups:m.groups,paths:m.segments})
 }
}
for(const source of ['stock','r9'])for(const name of names){
 const cut=1158,m=trialMeter(),flat=separationObserver(m.observe,64),paths=spatial(flat.observe,64)
 let input,at1160,at1176,ground=true,firstAfter
 const run=live(api,source,name,cut,(step,args)=>{
   if(step===cut)input=digest(args)
   if(step===1160)at1160=digest(args)
   if(step===1176)at1176=digest(args)
   if(step>=cut&&step<cut+72){
    ground&&=args[0].position.z===0&&args[0].velocity.z===0
    return paths.observe(step,args)
   }
 },12,83167)
 assert.equal(input,ref.starts[source+cut].fixed)
 const earlier=ref.rows.find(r=>r.cut===cut&&r.before===source&&r.after===name)
 if(earlier)assert.equal(run.sampleHash,earlier.sampleHash)
 if(name===source)assert.equal(at1160,starts.saved.find(r=>r.step===1160&&r.source===source).inputHash)
 const maxZ=Math.max(...m.loads.map(h=>h.z))
 const summary=m.summary(),episodes=paths.summary(summary.peak)
 const window=m.groups.filter(g=>g.time>=summary.peak.start-1e-12&&g.time<summary.peak.start+.1-1e-12)
 const integrated=f=>window.reduce((s,g)=>s+f(g),0)
 const startsHere=run.hits.filter(h=>h.time>=DT*cut-1e-12&&h.time<DT*(cut+72)-1e-12).length
 const row={name,prefix:source,input,ground,maxZ,oldEpisodes:flat.summary(summary.peak),at1160,at1176,preHash:run.preHash,hash:digest(m.groups),eventHash:run.eventHash,sampleHash:run.sampleHash,startsHere,summary,episodes,
   impulseNs:integrated(g=>g.loads.reduce((s,h)=>s+h.size,0)),workJ:integrated(g=>g.W),changeJ:integrated(g=>g.dK),
   early:m.loads.filter(h=>h.gap>1e-6).map(h=>[h.step,h.u,h.id,h.gap,h.prior,h.actual,h.afterOther,h.size])}
 windows.push(row);raw.push({mode:'live',row,groups:m.groups,records:paths.records,planarRecords:flat.records,jumps:paths.jumps,events:run.events})
 console.log(source,name,'peak,total,episodes(peak/all),fresh,prior,unjustified,pulls',summary.peak.peak,summary.raw,episodes.window.distinct,episodes.all.distinct,summary.early,summary.preload,summary.unjustified,summary.pulls,'Ns',row.impulseNs.toFixed(5))
}
save(label+'-burst.json',{fixed,windows});saveRaw(label+'-burst-raw',raw)
