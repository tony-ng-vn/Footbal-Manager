// Independent distance in Cartesian coordinates to the closest point of a
// solid vertical cylinder. Offset from world floor by the real sphere radius.
// At an invalid centre inside the solid, use the nearest exit feature.
import {v,DT,at,dot,minus,scale,mag,distance,vecAt,D,BR,H,RADIUS as R,MASS,energy,spinE,peakCount} from './probe.mjs'
import assert from 'node:assert/strict'
export function sample(p,b){
 const x=p.x-b.x,y=p.y-b.y,z=p.z+R,d=Math.hypot(x,y)
 const r=Math.max(d,BR)
 const nearest=v(BR*x/r,BR*y/r,Math.min(H,Math.max(0,z)))
 const delta=minus(v(x,y,z),nearest)
 const length=mag(delta)
 const radial=()=>d?v(x/d,y/d):v(1)
 const inside=d<=BR&&z<=H&&z>=0
 let gap=length-R,n
 if(inside){
   const top=Math.min(H-z,z),side=BR-d
   gap=-R-Math.min(top,side)
   n=top<side?v(0,0,z>=H/2?1:-1):radial()
 }else n=length?scale(delta,1/length):radial()
 return {gap,n,flatGap:Math.max(d-D,p.z-H),d,z:p.z,feature:inside?'inside':z<=H?'side':d<=BR?'cap':'rim'}
}
export function flight(q,a,b,lo=0,hi=1,path=at,shape='cylinder',N=128) {
 const value=u=>{
   const state=path(q,(u-lo)*DT)
   const d=sample(state.position,vecAt(a,b,u))
   return {u,...d,g:shape==='cylinder'?d.gap:d.flatGap}
 }
 const grid=[]
 for(let i=0;i<=N;i++)grid.push(value(lo+(hi-lo)*i/N))
 const points=[grid[0]]
 // Resolve a narrow minimum bracketed by adjacent free probes, including
 // one between two positive endpoints and one near an interval boundary.
 for(let i=0;i<=N;i++){
   const mid=grid[i],prev=grid[Math.max(0,i-1)],next=grid[Math.min(N,i+1)]
   if(mid.g<=prev.g&&mid.g<=next.g&&(mid.g<prev.g||mid.g<next.g)){
     let l=prev.u,r=next.u
     for(let j=0;j<42;j++){
       const third=(r-l)/3
       if(value(l+third).g<value(r-third).g)r-=third;else l+=third
     }
     points.push(value((l+r)/2))
   }
   if(i)points.push(mid)
 }
 points.sort((a,b)=>a.u-b.u)
 const best=points.reduce((a,b)=>a.g<=b.g?a:b)
 const index=points.findIndex(s=>s.g<=0)
 let first=null
 if(index===0)first=lo
 else if(index>0){
   let l=points[index-1].u,r=points[index].u
   for(let j=0;j<45;j++){
     const u=(l+r)/2
     if(value(u).g<=0)r=u;else l=u
   }
   first=r
 }
 const firstSample=first===null?null:value(first)
 let closing=null
 if(first!==null)closing=dot(minus(scale(minus(b,a),1/DT),path(q,(first-lo)*DT).velocity),firstSample.n)
 return {first,closing,firstSample,best,start:grid[0],end:grid[N],max:Math.max(...grid.map(t=>t.g))}
}
export function trialMeter(resolution=0){
 const groups=[],loads=[],segments=[],steps=[],anchors=[],whistles=[]
 let omitted=[],wall=[],begin=0,step,args
 const observe=(k,values)=>{
   step=k;args=values;begin=loads.length
   let touched=new Set()
   return {
     proposals(changes,fixed){omitted=structuredClone(changes);wall=structuredClone(fixed)},
     impulse(u,incoming,out,impulses,start,end,players,constraints){
       const time=(step+u)*DT,contacts=[]
       for(const c of impulses){
         const i=c.index,s=sample(incoming.position,vecAt(start[i],end[i],u))
         const swept=scale(minus(end[i],start[i]),1/DT)
         const delta=c.change.z===undefined?minus(out.velocity,incoming.velocity):c.change
         const J=scale(delta,MASS)
         const relative=minus(swept,incoming.velocity)
         const h={time,step,u,id:players[i].id,index:i,kind:c.strike?'strike':'touch',...s,
          commanded:args[2][i].swing,prepared:end[i].swing,spent:args[3].spent.has(i),normal:c.normal,normalError:mag(minus(s.n,c.normal)),foot:c.foot,swept,
          closing:dot(minus(c.foot,incoming.velocity),c.normal),actual:dot(relative,s.n),afterOther:dot(minus(swept,minus(out.velocity,delta)),s.n),
          after:dot(minus(out.velocity,swept),s.n),mismatch:dot(minus(c.foot,swept),c.normal),
          J,Jn:dot(J,c.normal),size:mag(J),W:dot(J,c.foot),travelW:dot(J,swept),prior:touched.has(i),simultaneous:constraints.length>1,
          powerRepeat:c.strike&&args[3].spent.has(i)}
         contacts.push(h);loads.push(h);touched.add(i)
       }
       const W=contacts.reduce((sum,c)=>sum+c.W,0),dK=energy(out)-energy(incoming)
       groups.push({time,step,u,q:incoming,out,loads:contacts,W,dK,excess:dK-W,spinChange:spinE(out)-spinE(incoming),speed:mag(out.velocity),proposals:omitted,fixed:wall})
       omitted=[];wall=[]
     },
     segment(q,lo,hi,last,start,end,path=at){
       if(!resolution)return
       const sweeps=[]
       for(let i=0;i<end.length;i++){
         const a=start[i],b=end[i]
         const d=flight(q,a,b,lo,hi,path,'cylinder',resolution)
         sweeps.push({id:args[1][i].id,a:vecAt(a,b,lo),b:vecAt(a,b,hi),...d})
       }
       segments.push({step,lo,hi,ball:q,last,sweeps})
     },
     finish(r){
       assert.equal(loads.length-begin,r.contacts.length)
       if(r.exit||r.frameHits?.length)whistles.push({step,exit:r.exit,frames:r.frameHits})
     },
     retained(q,feet,ankles){
       if(!resolution)return
       const gaps=feet.map((f,i)=>({id:args[1][i].id,...sample(q.position,f)}))
       steps.push({step,t:(step+1)*DT,q,feet:structuredClone(feet),ankles:structuredClone([...ankles]),gaps,raw:loads.length-begin})
     }
   }
 }
 const summary=()=>{
   const high=loads.filter(l=>l.z+R>H)
   const fresh=loads.filter(l=>!l.prior)
   const all=segments.flatMap(t=>t.sweeps)
   return {raw:loads.length,groups:groups.length,powered:loads.filter(h=>h.kind==='strike').length,high:high.length,
     early:fresh.filter(l=>l.gap>1e-6).length,highEarly:high.filter(l=>!l.prior&&l.gap>1e-6).length,
     preload:loads.filter(l=>l.prior&&l.gap>1e-6).length,unjustified:loads.filter(l=>l.gap>(l.prior ? .0020001 : .000001)).length,
     nonclosing:loads.filter(l=>!l.simultaneous&&l.actual<=0).length,pulls:loads.filter(l=>l.actual<=0&&l.afterOther<=0).length,
     repeat:loads.filter(l=>l.powerRepeat).length,wrongNormal:loads.filter(l=>l.normalError>1e-5).length,
     peak:peakCount(loads),Nseconds:loads.reduce((a,l)=>a+l.size,0),W:groups.reduce((a,g)=>a+g.W,0),dK:groups.reduce((a,g)=>a+g.dK,0),
     maxExcess:Math.max(0,...groups.map(g=>g.excess)),spinReversals:groups.filter(g=>dot(g.q.spin,g.out.spin)<-1e-8).length,
     maxSpeed:Math.max(0,...groups.map(g=>g.speed)),maxMismatch:Math.max(0,...loads.map(l=>Math.abs(l.mismatch))),
     minSweepGap:all.length?Math.min(...all.map(x=>x.best.gap)):null,minRetained:steps.length?Math.min(...steps.flatMap(t=>t.gaps.map(g=>g.gap))):null,
     last:loads.at(-1)?.time,lastSupport:steps.filter(t=>t.gaps.some(g=>g.gap<=.002000001)).at(-1)?.t}
 }
 return {observe,groups,loads,segments,steps,summary,whistles}
}
