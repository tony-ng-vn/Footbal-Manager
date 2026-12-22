import {writeFileSync} from 'node:fs'
import {panel,observe,summary} from './probe.mjs'
import {parts,partitioned,attempt} from './split.mjs'
import {challenges,grid,tap,lab} from './cases.mjs'
const {ARM,O}=process.env
const inputs=Object.fromEntries(panel('record').map(([name,args])=>[name,args]))
const q=grid('pressure').find(x=>x.name==='pressure-third-4-2-30');inputs[q.name]=q.args
for(const name of ['frame','tangentPost','postInFlight','collapse','return900','beforeLine','afterLine','third','dragReturn','exact1176'])inputs[name]=challenges()[name]
const out={}
const funcs=new Map()
for(const n of parts)funcs.set(n,await partitioned(n,{probe:true}))
for(const [name,args] of Object.entries(inputs)){
 const trials=[]
 for(const [n,fn] of funcs){
   const ob=observe(fn,args),a=summary(ob)
   if(n===1&&ob.a.hash!==attempt(tap.plain,args).hash)throw Error('tapped vs untapped '+name)
   trials.push({n,a,...n<=2?{ob}:{}})
 }
 out[name]=trials
 const groups=trials.map(t=>t.a.fault?'X':t.a.n).join('/')
 console.log(name,groups,'frames',trials.map(t=>t.a.post?.length).join('/'),'peak',Math.max(...trials.map(t=>t.a.largestGap)))
 if(name==='post-9873724')for(const t of trials.slice(0,2))
   console.log('last',t.n,t.ob.events.slice(-3).map(e=>[e.t,e.list[0].gap,e.list[0].u]),t.ob.segs.slice(-3).map(s=>[s.kind,s.t,s.dt]))
}
writeFileSync(O+'/focus-'+ARM+'.json',JSON.stringify(out))
