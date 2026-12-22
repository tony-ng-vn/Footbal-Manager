import {v,DT,at,vecAt,D,BR,H,RADIUS as R,load,digest,save} from './probe.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import {play,mirror,ball,boot,player,command,oracle} from './controls.mjs'
import assert from 'node:assert/strict'
const [,,label,...names]=process.argv
const api=await load(names)
const cases=[
 [1,ball(.06,.205,.124,-10,0,-1),1,0],
 [2,ball(.101,0,.124,0,0,-1),1,5],
 [7,ball(0,0,H),1,0],
 [8,ball(.06,.20997,.118,-10,0,-1,0,0,-35),1,0],
 [9,ball(.14,.19,.120055,-35,0,-.035,0,120),1,0],
 [10,ball(.14,0,.121,.42,0,-.7),7,5],
]
const results=[]
for(const [id,raw,n,swing] of cases)for(const sign of [-1,1]){
 const rows=[]
 for(const name of names){
  const info=api.info[name],m=trialMeter(96)
  const p=[player(sign)],spent=new Set(),ankles=new Map()
  let q=mirror(raw,sign),start=[boot()]
  if(id===7){start=[boot(-.08*sign),boot(.22*sign)];p.push(player(-sign,1))}
  const refs=[]
  for(let i=0;i<n;i++){
   let end=[boot(i===6?.04*sign:0,0,swing)]
   if(id===7)end=[start[0],boot(.195*sign)]
   if(ankles.size)info.recover(ankles,end,q,start)
   const j=end.length-1
   const ref=flight(q,start[j],end[j],0,1,id===7?(b,t)=>b:at,'cylinder',512)
   refs.push({step:i,ref})
   const {out,tr}=play(info,[q,p,p.map(x=>command(x,swing)),{start,end,spent,ankles},0],i,m)
   q=out.ball;info.yieldToBall(ankles,end,q);tr.retained(q,end,ankles);start=end
  }
  const summary={min:Math.min(...refs.map(r=>r.ref.best.g)),first:refs.find(r=>r.ref.first!==null)?.step,spent:spent.size,
     loads:m.loads.map(h=>[h.step,h.kind,h.u,h.gap,h.actual,h.n.z])}
  rows.push({name,refs,summary,groups:m.groups,steps:m.steps})
  if(sign===1)console.log(id,name,summary.min.toFixed(9),summary.spent,JSON.stringify(summary.loads.map(r=>r.map(x=>typeof x==='number'?+x.toFixed(7):x))))
 }
 results.push({id,sign,rows})
}
save(label+'-legacy-diff.json',results)
