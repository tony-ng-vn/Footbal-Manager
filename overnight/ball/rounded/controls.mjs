import {v,DT,at,dot,minus,scale,mag,vecAt,D,BR,H,RADIUS as R,url,traceTo,digest,save} from './probe.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import {gzipSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export const {rng}=await import(url('src/random.ts'))
const {cos,sin}=await import(url('src/small-match/angles.ts'))
const {impact}=await import(url('src/physics/strike.ts'))
const {passive}=await import(url('src/small-match/rules/compression.ts'))
export const ball=(x,y,z,vx=0,vy=0,vz=0,sx=0,sy=0,sz=0)=>({position:v(x,y,z),velocity:v(vx,vy,vz),spin:v(sx,sy,sz)})
export const boot=(x=0,y=0,swing=0)=>({x,y,swing,plant:1,phase:0})
export const player=(sign=1,i=0)=>({x:-.4*sign,y:0,vx:0,vy:0,facing:sign===1?0:Math.PI,id:'p'+i,team:i%2,number:i+1,keeper:false})
export const command=(p,swing=0)=>({action:swing?'pass':'hold',target:p,reason:'controlled',facing:p.facing,swing})
export function saveRaw(label,obj) {
 const buf=Buffer.from(JSON.stringify(obj,(_,v)=>v instanceof Map||v instanceof Set?[...v]:v))
 writeFileSync(new URL(label+'.json.gz',import.meta.url),gzipSync(buf,{level:1}))
}
export function play(info,args,step=0,m=trialMeter()) {
 const tr=m.observe(step,args)
 let out
 traceTo(tr)
 try{out=info.solve(...args);tr.finish(out)}finally{traceTo()}
 return {out,m,tr}
}
export const mirror=(q,sign)=>Object.fromEntries(Object.entries(q).map(([k,p])=>[k,v(sign*p.x,sign*p.y,p.z)]))
export function oracle(q,a,b,N=128) {
 let ref=flight(q,a,b,0,1,at,'cylinder',N)
 const speed=scale(minus(b,a),1/DT)
 const opening=dot(minus(q.velocity,speed),ref.start.n)
 // Only count a second approach following a strictly positive clearance witness.
 if(ref.start.g<1e-12 && opening>0) {
   let u=null
   for(let i=1;i<=N;i++) {
     const t=i/N
     if(sample(at(q,t*DT).position,vecAt(a,b,t)).gap>1e-12){u=t;break}
   }
   if(u!==null)
     ref=flight(q,a,b,u,1,(_,s)=>at(q,s+u*DT),'cylinder',N)
   else if(ref.first===0)ref.first=null
 }
 const hit=ref.first!==null&&ref.closing>=1e-6
 return {ref,speed,opening,hit}
}
export function one(info,q,a,b,sign=1) {
 const p=player(sign),spent=new Set()
 const args=[q,[p],[command(p,b.swing)],{start:[a],end:[b],spent,ankles:new Map()},0]
 const {out,m}=play(info,args)
 const h=m.loads[0],g=m.groups[0]
 if(!h)assert.deepEqual(out.ball,at(q,DT))
 let verify
 if(h){
   const manual=structuredClone(g.q)
   const foot=h.kind==='strike'?v(b.swing*cos(p.facing),b.swing*sin(p.facing)):scale(minus(b,a),1/DT)
   const ok=h.kind==='strike'?impact(manual,foot,h.n):impact(manual,foot,h.n,passive.rebound,passive.friction)
   for(const t of [manual.velocity,manual.spin])for(const k in t)t[k]=Math.fround(t[k])
   verify={ok:!!ok,dv:mag(minus(manual.velocity,g.out.velocity)),ds:mag(minus(manual.spin,g.out.spin)),pos:mag(minus(manual.position,g.out.position))}
 }
 return {out:out.ball,spent:spent.size,groups:m.groups,verify}
}
