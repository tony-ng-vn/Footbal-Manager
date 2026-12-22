// Match by input, never align contacts by ordinal after the paths diverge.
// Preserve all reported player loads, including guard prefixes and doubtful returns.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {tap,lab,grid,decode,challenges} from './cases.mjs'
import {rows} from './pairs.mjs'
import {partitioned} from './split.mjs'
import {ledge} from './ledger.mjs'
const {ARM:id,O,C}=process.env, {DT,sha,m,dot,add,sub}=lab
const json=p=>JSON.parse(readFileSync(O+'/'+p))
const reference=id!=='verified'
const real=reference?null:await partitioned(1,{meter:true})
const work=grid('pressure').map(q=>({...q,family:'pressure'}))
for(const mode of ['fresh','external',...(reference?[]:['dev'])])
 for(const q of rows(mode))work.push({...q,family:mode})
if(!reference)for(const mode of ['ceiling','oblique'])
 for(const q of grid(mode))work.push({...q,family:mode})
for(const [name,args] of Object.entries(challenges()))if(!reference||name==='exact1176')work.push({name,args,family:'fixed'})
const history=[]
if(!reference)for(const [tag,arm,k,input,before,now,out] of json('archive-compare.json')){
 if(sha(before)===sha(now))continue
 const path=C+'/caller/paths/'+tag+'-'+arm+'.json.gz'
 const {archive,groups}=JSON.parse(gunzipSync(readFileSync(path)))
 const args=decode(archive.find(t=>t.step===k))
 assert.equal(sha(args),input)
 const original=groups.filter(g=>g.step===k)
 const name=tag+'-'+arm+'-'+k
 history.push({name,k,input,previous:original.map(g=>[g.u*DT,g.loads.map(c=>[c.id,c.trigger,c.gap,c.u0,c.Jn,c.u1])]),now})
 work.push({name,args,family:'replay',out})
}
const tallies={},info={},suspect=[],lines=['input,arm,family,case,group,time_s,actor,reason,gap_m,max_open_m,relative_mps,if_removed_mps,normal_Ns,after_mps,translated_after_mps,credit_order']
for(const {name,args,family,out} of work){
 const input=sha(args), record=info[name]={input,family,groups:0,players:0,sequence:[]}
 const stats=tallies[family]??={rows:0,guards:0,groups:0,players:0,reasons:{},minReturnGap_m:null,spare:0,closingAfter:0}
 stats.rows++
 const submit=(time,who,reason,gap,peak,incident,without,j,post,rate,order)=>{
   stats.players++
   record.players++
   stats.reasons[reason]=(stats.reasons[reason]??0)+1
   if(!reference&&['crossed','returned'].includes(reason)){
     stats.minReturnGap_m=Math.min(stats.minReturnGap_m??Infinity,peak)
     if(peak<1e-10)stats.spare++
   }
   if(reason==='unresolved'||(rate< -1e-6&&reason!=='strike')){
     suspect.push({name,who,time,reason,gap,peak,rate})
     if(rate< -1e-6)stats.closingAfter++
   }
   lines.push([input,id,family,name,record.groups,time,who,reason,gap,peak,incident,without,j,post,rate,order].join(','))
 }
 if(reference){
   const a=tap.trace(0,{subdivisions:1})
   let orig,bad
   try {orig=tap.plain(...structuredClone(args))}catch(e){bad=e.message}
   try{
     const got=a.trace.run(0,tap.tapped,...structuredClone(args));assert.deepEqual(got,orig)
     record.output=sha(orig)
   }catch(e){
     if(!e.message.includes('did not converge'))throw e
     assert.equal(e.message,bad);record.guard=bad;stats.guards++
   }
   for(const g of a.groups){
     const order=g.loads.map(h=>h.id).sort().join('+')
     record.groups++;record.sequence.push(order)
     for(const h of g.loads){
       const reason=h.gap>1e-9?(h.trigger?'earlySweep':'openSupport'):h.strike?'strike':h.trigger?'sweep':'support'
       const without=dot(sub(add(g.b.velocity,h.J,-1/m),h.foot),h.normal)
       submit(g.u*DT,h.id,reason,h.gap,null,h.u0,without,h.Jn,h.u1,null,order)
     }
   }
 }else{
   const q=ledge(real,args,true,true,32)
   assert(!q.fault,name)
   record.output=sha(q.result)
   if(out)assert.equal(out,record.output)
   const list=q.events.filter(t=>t.active),peaks=new Map(),seen=new Set()
   for(const step of q.steps){
     for(const [key,v] of step.maximum)peaks.set(key,Math.max(peaks.get(key)??-Infinity,v))
     if(step.event!=='boot')continue
     const event=list[record.groups++]
     assert(Math.abs(step.hi-event.t)<1e-13)
     const tol=8*Number.EPSILON*Math.max(1,Math.abs(event.before.position.x),Math.abs(event.before.position.y))
     record.sequence.push([...event.active].sort().join('+'))
     for(const who of event.active){
       const h=event.loads.find(y=>y.who===who),max=peaks.get(who)
       const after=event.recoil.find(x=>x.id===who).rate
       let reason=!h.trigger?'induced':h.strike?'strike':event.t===0?'initial':max<=tol?'unresolved':seen.has(who)?'returned':'crossed'
       if(h.gap>tol||h.J<=0||(h.trigger?h.u0:h.without)>=0)reason='unresolved'
       submit(event.t,who,reason,h.gap,max,h.u0,h.without,h.J,h.u1,after,event.active.join('+'))
       peaks.set(who,h.gap);seen.add(who)
     }
   }
   assert.equal(record.groups,list.length)
   assert.equal(record.players,q.result.contacts.length)
 }
 stats.groups+=record.groups
}
if(!reference)for(const arm of ['reference','both']){
 const old=json('evidence-'+arm+'.json').info
 for(const [name,q] of Object.entries(old)){
   const now=info[name]
   assert.equal(now.input,q.input)
   const r=tallies[q.family]
   const diff=r[arm]??={same:0,more:0,less:0,regrouped:0,guard:0}
   diff[q.guard?'guard':q.players>now.players?'less':q.players<now.players?'more':sha(q.sequence)===sha(now.sequence)?'same':'regrouped']++
 }
}
const root=O+'/evidence-'+id
writeFileSync(root+'.json',JSON.stringify({tallies,info,suspect,history}))
writeFileSync(root+'.csv.gz',gzipSync(lines.join('\n')+'\n'))
console.log(id,JSON.stringify(tallies),'diagnostics',suspect.length, JSON.stringify(suspect.slice(0,3)))
