import {tap,lab,challenges,turn,grid} from './cases.mjs'
import {partitioned} from './split.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {m,M,I,r,v,scale,add,sub,dot,length,K,audit,DT,sha,url}=lab
const {D}=tap
const {field}=await import(url('src/small-match/model.ts'))
const {recoil}=await import(url('src/small-match/ankle.ts'))
const {supportFaces}=await import(url('src/small-match/rules/frame.ts'))
const point=(a,b,u)=>v(a.x+u*(b.x-a.x),a.y+u*(b.y-a.y))
const dist=(p,x)=>Math.hypot(p.x-x.x,p.y-x.y)-D
export function ledge(fn,args,details=false,verify=true,samples=0) {
 const [b,ps,cmd,feed,last,restart,pitch=field]=args
 const id=i=>i<0?'wall':ps[i].id
 const events=[],steps=[],errors=[],forces=[],notes=[]
 let triggers,group,a=0,segStart,contactSlots=new Set()
 const gap=(c,u,p,start,end)=>dist(p,point(start[c.index],end[c.index],u))
 const wallGap=(p)=>Math.hypot(Math.max(0,Math.abs(Math.abs(p.x)-pitch.length/2)-.05),Math.max(0,Math.abs(Math.abs(p.y)-pitch.goalWidth/2-.05)-.05),Math.max(0,p.z-pitch.goalHeight+r))-r
 function log(kind,u,incident,out,rows,walls,start,end,ids=[],bonus={}){
   const checked=audit(incident,rows,out,walls)
   const all=checked.loads.map(c=>{
      const unload=dot(sub(add(out.ball.velocity,c.J,-1/m),c.foot),c.normal)
      const space=c.wall?wallGap(incident.position):gap(c,u,incident.position,start,end)
      const translated=c.wall?v():scale(v(end[c.index].x-start[c.index].x,end[c.index].y-start[c.index].y),1/DT)
      const rate=dot(sub(incident.velocity,translated),c.normal)
      return {who:id(c.index),J:c.Jn,gap:space,u0:c.u0,u1:c.u1,without:unload,trigger:ids.includes(c.index),strike:c.strike,rate,
        ...details?{...c,J:c.Jn,vector:c.J}:{}}
   })
   const t={kind,t:u*DT,ball:out.ball.velocity.x,incoming:incident.velocity.x,loads:all,...bonus,dK:checked.dK,
    work:checked.normalWork+checked.tangentWork,errors:checked.errors}
   if(details)Object.assign(t,{before:structuredClone(incident),after:structuredClone(out.ball),
     gaps:start.map((x,i)=>[id(i),dist(incident.position,point(x,end[i],u))]),post:wallGap(incident.position)})
   events.push(t); errors.push(t.errors)
   for(const p of all)if(p.J>1e-12){
     if(p.gap>1.01e-13)notes.push(['gap',t.t,p.who,p.gap])
     if(p.trigger&&p.u0>=0)notes.push(['nonclosing trigger',t.t,p.who,p.u0])
     if(!p.strike&&Math.abs(p.rate-p.u0)>1e-7)notes.push(['pressure mismatch',t.t,p.who,p.u0,p.rate])
     if(p.trigger&&!p.strike&&p.rate>=0)notes.push(['opening trigger',t.t,p.who,p.rate])
     if(p.u0>1e-7&&p.without>=0)notes.push(['separating',p.who,p.u0,p.without])
   }
   return t
 }
 globalThis.ledger={
  flight({ball,free,elapsed,remaining,move,start,end,hit,obstacle,exit,first,load}){
    const hi=elapsed+remaining*(hit?first:obstacle?.frame.fraction??exit?.fraction??1)
    const p=move(ball,(hi-elapsed)*DT).position
    if(details)steps.push({lo:elapsed*DT,hi:hi*DT,event:hit?'boot':obstacle?'frame':exit?'exit':'cut',p,
      gaps:start.map((b,i)=>[id(i),dist(p,point(b,end[i],hi))]),start:start.map((b,i)=>[id(i),dist(ball.position,point(b,end[i],elapsed))]),
      wall:wallGap(p)})
    if(samples&&details){
      // Observe the real projected surfaces including recoil at that time.
      const s=steps.at(-1)
      const maximum=s.start.map(([key,g])=>[key,g])
      for(let k=1;k<=samples;k++){
        const t=elapsed+(hi-elapsed)*(k/samples),dt=(t-elapsed)*DT
        const raw=tap.travel(ball,dt)
        const prediction=load?.(raw,dt)
        const position=(prediction?.ball??raw).position
        const begin=start.slice(),finish=end.slice()
        if(prediction)for(const {index,change,normal,centre} of prediction.changes)recoil(begin,finish,feed.ankles?.get(index),elapsed+centre*dt/DT,index,change,normal)
        for(const [i,b] of begin.entries())maximum[i][1]=Math.max(maximum[i][1],dist(position,point(b,finish[i],t)))
        if(k===samples)s.privateEnd=begin.map((b,i)=>[id(i),dist(position,point(b,finish[i],t))])
      }
      s.maximum=maximum
    }
    segStart={t:elapsed,ball,start,end}
  },
  pressure({pressure,elapsed,duration,ball,free,start,end}){
    if(!pressure)return
    const fixed=supportFaces(ball.position,1e-13,pitch).filter(n=>Math.abs(dot(n,ball.velocity))<=1e-6)
    const q=audit(free,pressure.changes,pressure,fixed)
    const loads=q.loads.map(c=>{
      const item=pressure.changes.find(t=>t.index===c.index)
      const open=c.wall?wallGap(ball.position):gap(c,elapsed,ball.position,start,end)
      const x=c.wall?v():point(start[c.index],end[c.index],elapsed)
      const n=c.wall?c.normal:scale(v(ball.position.x-x.x,ball.position.y-x.y),1/(open+D))
      const rate=dot(n,sub(ball.velocity,c.foot))
      const hi=elapsed+duration/DT
      const after=c.wall?0:gap(c,hi,pressure.ball.position,start,end)
      const p=c.wall?v():point(start[c.index],end[c.index],hi)
      const d=c.wall?0:dist(pressure.ball.position,add(p,c.J,-(1-item.centre)*duration/M))
      const without=dot(sub(add(pressure.ball.velocity,c.J,-1/m),c.foot),c.normal)
      return {who:id(c.index),J:c.Jn,gap:open,rate,free:c.u0,after,corrected:d,centre:item?.centre,without}
    })
    const residual=Math.max(0,...q.loads.map(c=>length(c.Jt)))
    const record={t:elapsed*DT,h:duration,loads,errors:{...q.errors,friction:residual},dK:q.dK,work:q.normalWork+q.tangentWork}
    if(details)Object.assign(record,{in:ball.velocity,free:free.velocity,out:pressure.ball.velocity})
    forces.push(record)
    for(const p of loads)if(p.J>1e-12) {
      if(p.gap>1.01e-13)notes.push(['pressure over gap',p.gap])
      if(Math.abs(p.rate)>1.01e-6)notes.push(['pressure rate',p.rate])
      if(p.without>=1e-9)notes.push(['pressure separating',p.who,p.without])
    }
  },
  frame({elapsed,remaining,incident,obstacle,start,end}){
    const {normal,part,fraction,resting}=obstacle.frame
    const u=elapsed+remaining*fraction
    log(resting?'resting':part,u,incident,{ball:obstacle.ball,changes:[]},[],[normal],start,end)
  },
  candidates(cs){triggers=cs.map(c=>c.index);group=null},
  joint(out,fixed){group=[out,fixed]},
  group({elapsed,incident,resolved,start,end,hit}){
    if(details&&hit.pinned){assert.equal(steps.at(-1).event,'frame');steps.at(-1).event='boot';steps.at(-1).pinned=true}
    const cs=hit.constraints
    const [out,fixed]=group??[{ball:resolved.ball,changes:[{...cs[0],change:sub(resolved.ball.velocity,incident.velocity)}]},[]]
    assert.equal(out.ball,resolved.ball)
    const active=resolved.impulses.map(c=>id(c.index))
    const item=log(hit.release?'restitution':'compression',elapsed,incident,out,cs,fixed,start,end,triggers,{active})
    for(const who of active){
       const key=who+'/'+item.t
       if(contactSlots.has(key))notes.push(['duplicate',who,item.t])
       contactSlots.add(key)
    }
    for(const row of item.loads)if(row.J>1e-12&&row.who!=='wall'&&!active.includes(row.who))notes.push(['subevent',row.J,row.who])
  },
  after({elapsed,ball,start,end}){
    const q=events.at(-1)
    q.recoil=q.loads.filter(c=>c.who!=='wall').map(c=>{
      const i=ps.findIndex(p=>p.id===c.who)
      const b=point(start[i],end[i],elapsed)
      const n=scale(v(ball.position.x-b.x,ball.position.y-b.y),1/(D+c.gap))
      const f=scale(v(end[i].x-start[i].x,end[i].y-start[i].y),1/DT)
      return {id:c.who,rate:dot(n,sub(ball.velocity,f)),gap:dist(ball.position,b)}
    })
  }
 }
 let result,fault
 try{result=fn(...structuredClone(args))}catch(e){if(!e.message.includes('did not converge'))throw e;fault=e.message}
 if(verify&&!fault)assert.deepEqual(result,tap.plain(...structuredClone(args)))
 delete globalThis.ledger
 return {events,forces,steps,notes,result,fault}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) {
 const [name='frame',...ns]=process.argv.slice(2)
 const args=challenges()[name]??grid(name.split('-')[0]).find(q=>q.name===name).args
 for(const n of (ns.length?ns:[1]).map(Number)){
   const fn=await partitioned(n,{meter:true}),q=ledge(fn,args,true,n===1)
   console.log(JSON.stringify({n,name,...q}))
   console.error(n,q.events.length,q.forces.length,q.fault??'ok',q.notes)
   for(const row of q.events.slice(-15))console.error((row.t*1000).toFixed(12),row.kind,row.loads.map(l=>l.who+':'+l.u0.toPrecision(3)+'/'+l.J.toPrecision(3)).join('+'),
     'w nm',(row.post*1e9).toPrecision(3),'boots nm',row.gaps.filter(p=>Math.abs(p[1])<.01).map(([k,g])=>k+(g*1e9).toPrecision(3)).join(' '))
 }
}
