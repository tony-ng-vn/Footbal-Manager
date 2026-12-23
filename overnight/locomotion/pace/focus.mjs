import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=process.cwd()+'/', lab=root+'research/phase1/locomotion/pace/'
const {focus}=await import(lab+'branches.ts')
const {laws}=await import(lab+'variants.ts')
const {reference}=await import(root+'src/eleven/match.ts')
const [law,dest,which]=process.argv.slice(2)
const list=[[2202,'home-10',436,496,'pass'],[2204,'away-8',840,880,'offer'],[2201,'home-5',900,940,'offer']]
for (const [seed,id,at,end,test] of which==='miss'?list.slice(0,1):list){
 const r=focus(reference(seed),laws[law],id,at,end,test)
 const x=[r.stock,r.fixed,r.active]
 console.log(seed,id,x.map(t=>[t.firstChanged,t.newRequest,t.turn?.back??t.first?.time,t.first?.id]))
 if(seed===2202){
  for (let i=0;i<=29;i++){
   const a=x[0].trace[i],b=x[1].trace[i]
   const t=b.target,p=b.before
   const prev=x[1].trace[i-1]?.target
   const radial=prev?20*((t.x-p.x)*(t.x-prev.x)+(t.y-p.y)*(t.y-prev.y))/(b.demand/4):NaN
   const fmt=x=>Math.round(x*100)/100
   console.log(a.tick,a.action,...[b.pointRate,radial,b.demand/4,a.requested,b.requested,a.achieved,b.achieved,Math.hypot(b.after.x-a.after.x,b.after.y-a.after.y)].map(fmt))
  }
 }
 writeFileSync(dest+'/'+seed+'-'+id+'.json',JSON.stringify(r)+'\n',{flag:'wx'})
}
