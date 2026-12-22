// Independent one-contact Delassus calculation, grip, signed motor work and symmetry.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {lab} from './cases.mjs'
const {v,scale,add,sub,dot,length,cross,M,m,I,r,K,ball,sha,rng,url}=lab
const {coupled}=await import(url('src/small-match/rules/compression.ts'))
const tag=process.argv[2]||'dev',first=tag==='blind'?9887700:9873800
const rows=[],max={},counts={}
const note=(k,x,details)=>{if(!max[k]||max[k].x<x)max[k]={x,details}}
for(let k=0;k<64;k++) {
 const seed=first+k,g=rng(seed),range=(a,b)=>a+(b-a)*g()
 const angle=range(-Math.PI,Math.PI),n=v(Math.cos(angle),Math.sin(angle))
 for(const orientation of [-1,1]){
   const psi=angle+(orientation<0?Math.PI:0)+range(-1.29,1.29),axis=v(Math.cos(psi),Math.sin(psi))
   const foot=v(range(-5,5),range(-5,5)),speed=range(.04,6),slide=range(-6,6)
   const incoming=ball(add(add(foot,n,-speed),v(-n.y,n.x),slide),v(0,0,range(-20,20)))
   for(const stage of ['support','compression','impact']){
     const c={index:0,strike:false,normal:n,foot,stop:{axis,rate:0}}
     const sol=coupled(incoming,[c],[],stage),q=sol.changes[0],out=sol.ball
     const J=scale(q.change,m),R=scale(q.driver,m),Jn=dot(J,n),T=add(J,n,-Jn)
     const after=add(foot,sub(R,J),1/M)
     const w=dot(R,foot)
     const dK=K(out)-K(incoming)+.5*M*(dot(after,after)-dot(foot,foot))
     const loss=w-dK,rate=dot(sub(after,foot),axis),opening=dot(sub(out.velocity,after),n)
     const envelope=dot(n,axis)
     const exact=speed/(1/m+(1-Math.min(0,envelope)**2)/M)
     const err={momentum:length(sub(add(scale(sub(out.velocity,incoming.velocity),m),sub(after,foot),M),R)),
       torque:length(sub(scale(sub(out.spin,incoming.spin),I),cross(scale(n,-r),J))),pull:Math.max(0,dot(R,axis),-Jn),
       direction:length(sub(R,scale(axis,dot(R,axis)))),motorRate:Math.max(0,rate),complementarity:Math.abs(rate)*length(R),
       cone:Math.max(0,length(T)-(stage==='support'?0:.08*Jn)),gain:Math.max(0,-loss),
       penetration:Math.max(0,-opening),support:stage==='support'?Math.abs(Jn-exact):0,
       returnDelta:stage==='impact'?Math.abs(opening-.31*speed):0}
     const info={seed,orientation,stage,rate,opening,Jn,driver:dot(R,axis),w,dK,loss,speed,slip:slide}
     for(const [name,x] of Object.entries(err)){note(name,x,info);if(x>1e-7)counts[name]=(counts[name]??0)+1}
     rows.push({...info,err})
   }
 }
}
const report={first,rows:rows.length,digest:sha(rows),positive:rows.filter(o=>o.w>0).length,braking:rows.filter(o=>o.w<0).length,
 released:rows.filter(o=>o.driver===0).length,max,counts}
writeFileSync(process.env.O+'/direct-'+tag+'.json',JSON.stringify(report,null,2))
console.log(tag,report.rows,report.positive,report.braking,report.released,counts)
console.log(Object.fromEntries(Object.entries(max).map(([k,v])=>[k,v.x])))
