import {panel,observe} from './probe.mjs'
import {partitioned} from './split.mjs'
import {writeFileSync} from 'node:fs'
const output=[]
for(const n of [1,2,4,8,16,32]){
 const fn=await partitioned(n,{probe:true})
 const obs=observe(fn,panel('record')[3][1])
 const cells=obs.loads.map(x=>[x.t,x.h,x.list.map(q=>[q.who,q.jn,q.work,q.gap,q.rate])])
 console.log(n,obs.a.fault??obs.a.groups,'hit',obs.events.map(e=>e.t),'loads',JSON.stringify(cells.slice(-2)), 'stop',obs.stops.map(x=>x.t))
 output.push({n,obs})
}
writeFileSync(process.env.O+'/path-'+process.env.ARM+'.json',JSON.stringify(output))
