// Capture delivered paths rather than inferred free recoil. The hooks stop at the solver boundaries.
import {readFileSync, writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {tap,control,lab,turn} from './cases.mjs'
import {attempt,partitioned,parts} from './split.mjs'
import {rows,pair} from './pairs.mjs'
const {v,ball,DT,sha,m,M,K,dot,add,sub,scale,length,r,I,cross}=lab,{D}=tap,{setup,f}=control
const {footAt,relative,curve}=await import(lab.url('src/small-match/ankle.ts'))
export const read=p=>JSON.parse(readFileSync(process.env.O+'/'+p))
export function one(U=1,reserve=0,ballSpeed=U,gap=0,roll=false,side=0){
 const q=setup(ball(v(ballSpeed),v(0,roll?ballSpeed/r:0)),[f(-D-gap,0,0,U,side)],1,false)
 q[3].ankles=new Map([[0,{x:reserve-.29,y:0}]])
 return q
}
export function two(reserve=0,U=.2,other=0){
 const b=ball(); b.position.z=.005
 const q=setup(b,[f(-D,0,0,U),f(D,0,0,other,0,Math.PI,'B')],1,false)
 q[3].ankles=new Map([[0,{x:reserve-.29,y:0}]])
 return q
}
export function panel(which) {
 const sole=[['locked',one()],['2mm',one(1,.002)],['free',one(1,.29)],['moving-away',one(.8,0,1)],['zero',one(0)],
  ['1mm',one(1,0,1,.001)],['one-ulp',one(1,0,1,2**-55)],['slow',one(.05)],['rolling',one(.05,0,.05,0,true)],
  ['catch',one(.05,0,0)],['later',one(.05,.002,0)],['glance',one(1,0,1,2e-4,false,3)]]
 if(which==='one')return [...sole,['inner-pressure',one(1,.00001)],['front-stop',one(1,.58)],['depart',one(1,0,1+5e-7)],['slower',one(.2)],['faster',one(4)]]
 if(which==='two')return read('stop.json').rows.map(({oracle})=>['mm-'+(oracle.r*1000).toFixed(6),two(oracle.r),oracle])
 if(which==='record')return [...rows('external').map(x=>[x.name,x.args]),['post-9873724',pair(9873724)[0]]]
 throw Error(which)
}
const xy=(a,b,s)=>v(a.x+s*(b.x-a.x),a.y+s*(b.y-a.y))
const velocity=(a,b)=>v((b.x-a.x)/DT,(b.y-a.y)/DT)
const mul=(c,k)=>scale(v(c.x,c.y,c.z),k)
export function observe(fn,input,samples=0){
 const [b,ps,cmd,feet]=input
 const driver=ps.map((p,i)=>velocity(feet.start[i],feet.end[i]))
 const id=i=>ps[i].id
 const loads=[],events=[],segs=[],stops=[],onsets=[],ground=[]
 let last,pending,pre,beforeGround
 function at(i,start,end,s,pos){
   const a=start[i],b=end[i],c=footAt?.(a,s,b.x-a.x,b.y-a.y)
   const x=c?pos.x-c.x:pos.x-a.x-s*(b.x-a.x),y=c?pos.y-c.y:pos.y-a.y-s*(b.y-a.y)
   const d=relative?.(pos,a,s,b.x-a.x,b.y-a.y)
   const turn=curve?.(a,s),ax=x-(turn?.x??0),ay=y-(turn?.y??0)
   return {gap:d?Math.hypot(d.x,d.y)-D:Math.hypot(x,y)-D,world:Math.hypot(ax,ay)-D,v:add(velocity(a,b),v(turn?.vx,turn?.vy)),
    boot:v(pos.x-ax,pos.y-ay),turn}
 }
 function entry(c,ball,start,end,s) {
   const i=c.index,p=at(i,start,end,s,ball.position),normal=c.normal
   const J=mul(c.change,m),R=mul(c.driver??v(),m)
   const u=dot(sub(ball.velocity,c.foot),normal),onset=dot(sub(ball.velocity,p.v),normal)
   const expected=add(p.v,sub(R,J),1/M)
   return {who:id(i),gap:p.gap,world:p.world,u,onset,normal,J,R,work:dot(R,driver[i]),rate:c.stop?.rate,jn:dot(J,normal),
    expected,prev:p.v,foot:c.foot,swung:c.strike}
 }
 globalThis.probe={
  groundStart({start,end}){beforeGround={a:start.slice(),b:end.slice()}},
  ground({elapsed,ball,grounded,ground:q,start,end}){
   const list=beforeGround?q.changes.map(c=>({...entry(c,grounded,beforeGround.a,beforeGround.b,elapsed),
    delivered:at(c.index,start,end,elapsed,grounded.position).v})):[]
   ground.push({t:elapsed*DT,before:ball,grounded,result:q,list})
  },
  onset({elapsed,remaining,onset,first}){
    if(onset<first)onsets.push((elapsed+onset*remaining)*DT)
    if(onsets.length>200)throw new Error('Incompatible observer excess contact onsets')
  },
  flight({ball,free,elapsed,remaining,move,start,end,hit,obstacle,exit,first,load}){
   const hi=elapsed+remaining*(hit?first:obstacle?.frame.fraction??exit?.fraction??1)
   const lo=elapsed,t=lo*DT,dt=(hi-lo)*DT
   const gaps=start.map((a,i)=>at(i,start,end,elapsed,ball.position).gap)
   const peak=gaps.slice()
   const involved=gaps.map((g,i)=>g<.05?i:-1).filter(i=>i>=0)
   if(samples)for(let k=1;k<=samples;k++){
     const h=k*dt/samples, s=lo+h/DT
     const raw=tap.travel(ball,h),p=load?.(raw,h)
     for(const i of involved){
       const c=p?.changes.find(c=>c.index===i)
       const boot=xy(start[i],end[i],s)
       if(c){
        const factor=-(1-c.centre)*h*m/M
        boot.x+=factor*(c.change.x-(c.driver?.x??0))
        boot.y+=factor*(c.change.y-(c.driver?.y??0))
       }
       const a=(p?.ball??raw).position
       peak[i]=Math.max(peak[i],Math.hypot(a.x-boot.x,a.y-boot.y)-D)
     }
   }
   segs.push({t,dt,gaps,peak,kind:hit?'hit':obstacle?'post':exit?'exit':'end'})
  },
  pressure({pressure,elapsed,duration,ball,free,start,end,drive,load,travel}){
   if(!pressure)return
   const list=pressure.changes.map(c=>({...entry(c,ball,start,end,elapsed),centre:c.centre}))
   const path=[]
   if(drive)for(let j=1;j<=4;j++){
     const h=duration*j/4, q=j===4?pressure:load(travel(ball,h),h)
     if(!q)continue
     const a=start.slice(),b=end.slice()
     for(const c of q.changes){
       drive.press(a,b,elapsed,h,c,ball)
       const p=at(c.index,a,b,elapsed+h/DT,q.ball.position)
       const k=list.findIndex(l=>l.who===id(c.index)),J=mul(c.change,m),jn=dot(J,c.normal)
       const reaction=add(J,sub(p.v,list[k].prev),M)
       const w=dot(reaction,driver[c.index])
       path.push({j,k,jn,gap:p.gap,world:p.world,reaction,w,v:p.v})
     }
   }
   loads.push({t:elapsed*DT,h:duration,list,before:ball,free,after:pressure.ball,path})
  },
  group({elapsed,incident,resolved,start,end,hit}){
   pending=resolved.impulses.map(c=>c.index)
   events.push({t:elapsed*DT,before:structuredClone(incident),after:structuredClone(resolved.ball),
    list:resolved.impulses.map(c=>({...entry(c,incident,start,end,elapsed),cause:hit.constraints.some(x=>x.index===c.index&&x.rebound!==undefined)}))})
  },
  after({elapsed,ball,start,end}){
   const e=events.at(-1)
   e.actual=structuredClone(ball)
   pending.forEach((i,k)=>{
    const load=e.list[k],q=at(i,start,end,elapsed,ball.position)
    load.delivered=q.v
    load.out=dot(sub(ball.velocity,q.v),load.normal)
   })
  },
  end({elapsed,free,start,end}){last=start.map((b,i)=>at(i,start,end,elapsed,free.position))},
  stop(o){stops.push(o)},
  beforeStop({free,start,end}){pre={free,start:start.slice(),end:end.slice()}},
  onStop({elapsed,bound,stopImpulse,start,end}){
    const list=stopImpulse.changes.map(c=>entry(c,pre.free,pre.start,pre.end,elapsed))
    for(const i of bound.indices){
      const load=list.find(c=>c.who===id(i)),t=elapsed*DT
      const a=velocity(pre.start[i],pre.end[i]),b=velocity(start[i],end[i])
      const reaction=add(load?.J??v(),sub(b,a),M)
      const work=dot(reaction,driver[i])
      const dK=K(stopImpulse.ball)-K(pre.free)+.5*M*(dot(b,b)-dot(a,a))
      stops.push({t,i,reaction,work,dK,loss:work-dK,list,before:pre.free,after:stopImpulse.ball,boot:[a,b]})
    }
  }
 }
 let a
 try{a=attempt(fn,input)}finally{delete globalThis.probe}
 return {a,loads,events,segs,last,stops,onsets,ground}
}
export const total=(items,fn)=>items.reduce((s,x)=>s+fn(x),0)
export const max=(items,fn)=>Math.max(0,...items.map(fn))
export function summary(obs) {
 const {a,loads,events,segs,last,stops}=obs
 const held=loads.flatMap(q=>q.list).filter(q=>q.jn>1e-12)
 const all=[...held,...events.flatMap(e=>e.list)]
 return {n:a.groups,fault:a.fault,x:a.b?.position.x,v:a.b?.velocity.x,spin:a.b?.spin.y,hash:a.hash,
  times:events.map(e=>e.t),gap:last?.[0].gap,groups:events.map(e=>e.list.map(p=>p.who)),onsets:obs.onsets,
  open:held.filter(q=>q.gap>0).length,largestGap:max(all,c=>c.gap),minimumOut:-max(events.flatMap(q=>q.list),p=>-p.out),
  contact:total(all,q=>q.J.x),pressure:total(held,q=>q.J.x),work:total(all,q=>q.work),driver:total(all,q=>q.R.x),
  stops:stops.map(r=>[r.t,r.reaction,r.work]),post:a.frames}
}
export async function test(tag,which,ideal=false) {
 const funcs=new Map()
 for(const n of which==='one'?[...parts,64]:parts)funcs.set(n,await partitioned(n,{probe:true,ideal}))
 const data=[]
 for(const [name,input,oracle] of panel(which)){
   const trials=[]
   for(const [n,fn] of funcs){
     const a=observe(fn,input)
     if(n===1&&!ideal)assert.equal(a.a.hash,attempt(tap.plain,input).hash)
     const sym=[]
     for(const [s,r] of [[1,true],[-1,false],[-1,true]]){
       const b=attempt(fn,input,s,r)
       if(a.a.hash!==b.hash||a.a.groups!==b.groups)sym.push([s,r,b.hash])
     }
     const q=summary(a)
    trials.push({n,q,sym,...(n===1||n===2&&which!=='one'||q.fault&&n===32)?{a}:{}})
   }
   const q=trials[0].q
   console.log(name,trials.map(t=>t.q.fault?'X':t.q.n).join('/'),'v',q.v?.toFixed(9),'gap um',(1e6*q.gap).toFixed(5),
    'Jx',q.contact.toFixed(9),'work',q.work.toFixed(9),'sym',total(trials,t=>t.sym.length),'over',max(trials,t=>t.q.largestGap))
   data.push({name,input:sha(input),oracle,trials})
 }
 writeFileSync(process.env.O+'/'+tag+'-'+which+(ideal?'-ideal':'')+'.json',JSON.stringify(data))
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const [tag,...sets]=process.argv.slice(2)
 for(const item of sets)await test(tag,item.split('-')[0],item.endsWith('-ideal'))
}
