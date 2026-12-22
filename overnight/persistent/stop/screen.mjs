import {writeFileSync} from 'node:fs'
import {grid,challenges,tap,lab} from './cases.mjs'
import {partitioned,parts,attempt,cmp} from './split.mjs'
import {panel,observe,summary,max} from './probe.mjs'
const {sha}=lab,arm=process.env.ARM,o=process.env.O
const funcs=new Map()
for(const n of parts)funcs.set(n,await partitioned(n,{probe:true}))
const out=[]
for(const [family,inputs] of [['pressure',grid('pressure')],['named',Object.entries(challenges()).map(([name,args])=>({name,args}))]]){
 let misses=0,faults=0,worst=0,peak=0
 for(const {name,args} of inputs){
   const original=attempt(tap.plain,args)
   const trials=[]
   for(const n of [1,2,32]){
     const result=attempt(funcs.get(n),args)
     if(result.fault)faults++
     worst=Math.max(worst,result.groups)
     const loss=cmp(original,result)
     if(!loss.sequence||!loss.frames)misses++
     if(loss.deltaV>peak)peak=loss.deltaV
     trials.push({n,groups:result.groups,...loss})
   }
   out.push({family,name,original,trials})
 }
 console.log(family,inputs.length,'faults',faults,'order/frames changes',misses,'worst',worst,'peak speed',peak)
}
writeFileSync(o+'/screen-'+arm+'.json',JSON.stringify(out))
const picks=[...panel('one').filter(([s])=>s==='later'||s==='catch'),panel('two')[1],panel('record').at(-1),panel('record')[3]]
const history=[]
for(const [name,args] of picks){
 for(const n of [1,2,4,16]){
   const obs=observe(funcs.get(n),args,256)
   const q=summary(obs)
   history.push({name,n,q,obs})
   if(n>2)continue
   console.log(name,n,'groups',q.n,'act',q.onsets.length,'max gap',q.largestGap,'v',q.v,'pressure',q.pressure)
   for(const ev of obs.events.slice(-3)){
     const prev=obs.segs.filter(s=>s.t<ev.t+1e-16&&s.t+s.dt<=ev.t+1e-15).at(-1)
     console.log(' ',1e3*ev.t,ev.list.map(c=>[c.who,c.gap,c.u,c.out,c.jn].join('/')).join(' '),'peak',prev?.peak[0])
   }
   for(const w of obs.loads.slice(-3))console.log('  F',w.t*1e3,w.h*1e3,w.list.map(c=>[c.gap,c.jn,c.centre].join('/')),'before',w.before.velocity.x,'after',w.after.velocity.x,w.after.spin.y)
 }
}
writeFileSync(o+'/detail-'+arm+'.json',JSON.stringify(history))
