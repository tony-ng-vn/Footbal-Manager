// Separate conditional impulse replays from independent match continuations.
// Each input is checked by hash before conversion back to a motor state.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {lab,tap,orig,decode,challenges,grid} from './cases.mjs'
import {rows} from './pairs.mjs'
import {ledge} from './ledger.mjs'
import {partitioned,parts} from './split.mjs'
const {O,C}=process.env,{DT,sha,dot,length,v,sub}=lab
const data=x=>JSON.parse(x.endsWith('gz')?gunzipSync(readFileSync(x)).toString():readFileSync(x))
const stats={},csv=[],timelines=[],flags=[],samples=[],counts={},freeze=data(O+'/FREEZE.json')
const funcs=new Map()
for(const n of parts)funcs.set(n,await partitioned(n,{meter:true}))
const groupName=q=>q.map(g=>g.loads.map(h=>h.id).join('+')).join('/')
const count=(key,n=1)=>counts[key]=(counts[key]??0)+n
function solve(name,step,args,n,sampleCount,emit,check=false){
 const q=ledge(funcs.get(n),args,true,n===1,sampleCount)
 const g=q.events.filter(x=>x.active),segments=q.steps.filter(s=>s.event==='boot')
 const gaps=new Map(),seen=new Map()
 let j=0
 for(const seg of q.steps){
   for(const [id,d] of seg.maximum)gaps.set(id,Math.max(gaps.get(id)??-Infinity,d))
   if(seg.event!=='boot')continue
   const e=g[j++]
   if(!e)continue
   assert(Math.abs(seg.hi-e.t)<1e-14)
   for(const h of e.loads) {
     if(h.J<1e-12||h.who==='wall')continue
     const who=h.who,clear=gaps.get(who)
     const previous=seen.get(who)
     const time=(step*DT+e.t)
     const actual=e.recoil.find(r=>r.id===who)
     const type=!h.trigger?'induced':h.strike?'swing':e.t===0?'entry':previous!==undefined?'repeat_trigger':'crossing'
     const trigger=h.trigger?h.u0:h.without
     const onset=clear>tap.give
     if(check){
       count('loads');count(type)
       if(h.gap>1e-13||trigger>=0)flags.push([name,n,step,who,'bad gap or reaction',h.gap,trigger])
       if(previous!==undefined&&e.t===previous)flags.push([name,n,step,who,'same time'])
       if(h.trigger&&!h.strike&&h.rate>=0)flags.push([name,n,step,who,'outward',h.rate])
       if(e.t>0&&h.trigger&&clear<=1e-13)count('triggerWithoutResolvedFlight')
       const tol=8*Number.EPSILON*Math.max(1,Math.abs(e.before.position.x),Math.abs(e.before.position.y))
       if(e.t>0&&h.trigger&&clear<=tol)flags.push([name,n,step,who,'no sampled clearance beyond coordinate roundoff',clear,tol])
       if(e.t>0&&h.trigger&&clear<=0)flags.push([name,n,step,who,'zero clear interval',clear])
       if(!h.strike&&actual.rate< -1e-6)flags.push([name,n,step,who,'translated residual closing',actual.rate])
     }
     if(emit)csv.push([name,step,Math.floor(step/6),step%6,n,e.t/DT,time,who,type,clear,onset,h.gap,h.u0,h.rate,h.without,h.J,h.u1,actual.rate,e.dK,e.active.join('+')])
     gaps.set(who,h.gap);seen.set(who,e.t)
   }
 }
 if(!q.fault)assert.equal(j,g.length)
 return q
}
const tagList=['stock','r9','9873900','9873901']
const arms=['reference','solver','caller','both']
const list=q=>q.result.contacts.map(h=>[h.index,h.kind,h.fraction])
for(const tag of tagList){
 const compare={}
 const history=['stock','r9'].includes(tag)
 for(const arm of ['reference','both','verified']){
  const item=data(O+'/live-'+arm+'-'+tag+'-32.json.gz')
  const {result:d,archive}=item
  compare[arm]={config:d.config,pre:d.preHash,entry:d.summary.starts[d.cut],steps:d.states,frame:d.frameHashes,
   sampleHash:d.sampleHash,hits:d.matchHits,groups:d.summary.groups,onsets:d.summary.all.onsets,peak:d.summary.peak.raw,open:d.summary.support.open,
   freshMax:d.summary.support.maxChordGap,joint:d.summary.joint,passiveRepeats:d.summary.all.sustainedPassive,contacts:[]}
  let replayed=0,different=0
  const paired=[]
  for(const row of archive){
    const args=decode(row)
    const q=solve(tag+'/'+arm,row.step,args,1,arm==='verified'?96:16,true,arm==='verified')
    if(q.fault)throw Error([tag,arm,row.step,q.fault].join('/'))
    if(arm==='verified'){
      assert.equal(sha(q.result),row.outputHash)
      replayed++
    }
    const earlier=d.groups.filter(g=>g.step===row.step)
    const old=groupName(earlier),now=q.events.filter(e=>e.active).map(e=>e.active.join('+')).join('/')
    const sameActor=JSON.stringify(earlier.map(g=>g.loads.map(h=>h.id).sort()))===JSON.stringify(q.events.filter(e=>e.active).map(e=>[...e.active].sort()))
    if(!sameActor)different++
    if(old||now)paired.push({k:row.step,old,now,sameActor,input:row.inputHash,original:row.outputHash,candidate:sha(q.result)})
  }
  for(const g of d.groups)for(const h of g.loads)timelines.push([tag,arm,g.step,Math.floor(g.step/6),g.step%6,g.u,g.t,h.id,h.trigger,h.strike,h.gap,h.Jn,h.u0,h.u1,h.episode,h.cause])
  Object.assign(compare[arm],{replayed,different,paired})
 }
 for(const arm of ['reference','both']){
  const a=compare[arm],b=compare.verified
  assert.equal(a.config,b.config);assert.equal(a.entry,b.entry);assert.equal(a.pre,b.pre)
  a.firstStep=a.steps.find(([k,hash],i)=>hash!==b.steps[i][1])?.[0]
  a.firstFrame=a.frame.findIndex((x,i)=>x!==b.frame[i])
 }
 for(const row of Object.values(compare)){delete row.steps;delete row.frame;delete row.contacts}
 stats[tag]=compare
 console.log(tag,Object.entries(compare).map(([k,p])=>[k,p.hits,p.onsets,p.open,p.different,p.firstStep,p.firstFrame,p.replayed]))
}
const archived=[]
for(const tag of ['stock','r9'])for(const arm of arms){
 const basename=C+'/caller/paths/'+tag+'-'+arm
 const v=data(basename+'.json.gz'),meta=data(basename+'.meta')
 assert.equal(sha(v.archive),meta.pathHash)
 if(arm==='reference'||arm==='both')assert.equal(meta.sampleHash,stats[tag][arm].sampleHash)
 let changed=0,total=0
 for(const row of v.archive){
   const args=decode(row)
   const r=tap.plain(...args)
   const orig=row.result.contacts.map(h=>[h.index,h.kind])
   const now=r.contacts.map(h=>[h.index,h.kind])
   const same=sha(orig)===sha(now)
   if(!same)changed++
   total+=r.contacts.length
   if(orig.length||now.length)archived.push([tag,arm,row.step,row.inputHash,orig,now,sha(r)])
 }
 console.log(tag,arm,'same-input playbacks',v.archive.length,'changed sequences',changed,'old vs candidate',meta.raw,total)
}
const fixed=challenges()
for(const [name,args] of Object.entries(fixed)) {
 const q=solve(name,0,args,1,128,true,true)
 if(['stock1160','r91160','exact1176','long','short','dragReturn','return900','third','opposed','late','frame','collapse','postInFlight'].includes(name)) {
   const trim=s=>s.filter(([,g])=>g<.06)
   samples.push({name,input:sha(args),events:q.events,forces:q.forces,steps:q.steps.map(s=>({...s,gaps:trim(s.gaps),start:trim(s.start),maximum:trim(s.maximum),privateEnd:trim(s.privateEnd)})),end:q.result.ball})
 }
}
const novel=[]
for(const family of ['fresh','dev','external']){
 const x=data(O+'/verified-'+family+'.json')
 const cohort=rows(family)
 for(const [name,a,b] of x.splits.names){
  if(new Set(a).size<=1&&new Set(b).size<=1)continue
  if(name.endsWith('false-47'))continue
  for(const n of parts){
   const q=solve(family+'/'+name,0,cohort.find(z=>z.name===name).args,n,128,true,true)
   novel.push({name,n,rows:q.events.map(e=>[e.t,e.kind,e.active,e.loads.map(l=>[l.who,l.J,l.gap,l.u0,l.u1])]),forces:q.forces.length,notes:q.notes,velocity:q.result.ball.velocity})
  }
 }
}
const changed=['oblique','ceiling','pressure'].flatMap(family=>{
 const rows=grid(family)
 return data(O+'/final-'+family+'-split.json').names.filter(([name,a,b])=>new Set(a).size>1||new Set(b).size>1).map(([name])=>rows.find(q=>q.name===name))
})
for(const diff of changed) for(const n of parts){
 const q=solve(diff.name,0,diff.args,n,32,true,true)
 novel.push({name:diff.name,n,rows:q.events.map(e=>[e.t,e.kind,e.active,e.loads.map(l=>[l.who,l.J,l.gap,l.u0,l.u1])]),forces:q.forces.length,notes:q.notes,velocity:q.result.ball.velocity})
}
const write=(key,d)=>writeFileSync(O+'/'+key,JSON.stringify(d,null,2))
write('live-compare.json',stats);write('archive-compare.json',archived)
write('split-changes.json',novel);write('chronology-checks.json',{counts,flags})
writeFileSync(O+'/named.json.gz',gzipSync(JSON.stringify(samples)))
const toCSV=(name,header,rows)=>writeFileSync(O+'/'+name+'.csv',header+'\n'+rows.map(a=>a.join(',')).join('\n')+'\n')
toCSV('chronology','case,step,tick,substep,splits,fraction,time_s,actor,role,max_clear_m,over_give,gap_m,nominal_before_mps,translated_before_mps,if_removed_mps,normal_Ns,nominal_after_mps,translated_after_mps,group_dK_J,credit_order',csv)
toCSV('live-contacts','tag,arm,step,tick,substep,fraction,time_s,actor,trigger,strike,gap_m,normal_Ns,before_mps,after_mps,episode,reason',timelines)
console.log('audit',counts,'flags',flags.length,flags.slice(0,5))
