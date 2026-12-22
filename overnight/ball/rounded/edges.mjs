// Against a whole-ball line, an actual post rebound and a shifted free flight.
// time() finds the independent first line crossing on the partial trajectory.
import {load,read,save,digest,DT,H,RADIUS as R,D,BR,at,vecAt,mag,dot,minus,scale,v,url,traceTo} from './probe.mjs'
import {play,saveRaw,oracle,one,mirror,ball,player,command,boot,rng} from './controls.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import assert from 'node:assert/strict'
const [,,label,from,to,...names]=process.argv
const api=await load(['stock',...names])
const {field}=await import(url('src/small-match/model.ts'))
const line=field.length/2+R,rows=[],details=[]
function time(q,sign){
 let lo=0,hi=1
 for(let i=0;i<50;i++){
  const t=(lo+hi)/2
  if(at(q,t*DT).position.x*sign>=line)hi=t;else lo=t
 }
 return hi
}
function initial(q){
 const pieces=[]
 traceTo({segment(q,lo,hi,last,a,b,path=at){pieces.push({q,lo,hi,last})}})
 let r
 try{r=api.info.stock.solve(q,[],[],{start:[],end:[],spent:new Set()},0)}finally{traceTo()}
 return {pieces,result:r}
}
for(let seed=+from;seed<=+to;seed++)for(const sign of [-1,1]){
 const r=rng(seed),z=.046+r()*.052,vx=11+r()*9,spin=r()*90-45,down=.15+r()*.45
 const x=line-.04
 const q=mirror(ball(x,0,z,vx,0,-down,0,spin,spin*.15),sign)
 const u=time(q,sign)
 const p=at(q,u*DT).position
 const reach=BR+Math.sqrt(R*R-(p.z+R-H)**2)
 const after=initial(mirror(ball(15.81,2.05,z,16,0,-down,0,spin,0),sign))
 assert.equal(after.result.frameHits?.[0].part,'post')
 const bounce=after.pieces[1]
 const dest=bounce.last.position
 const reachEnd=BR+Math.sqrt(R**2-(dest.z+R-H)**2)
 const lineOffset=.0003+r()*.0037,postOffset=.002+.009*r()
 for(const side of [-1,1])for(const type of ['line','post','phase']){
   let start=q,b=boot(sign*(line+reach+side*lineOffset),p.y),a=b,ref,hit,referenceFrame,referenceLine,off=0,originalTime,initialGap
   if(type==='line'){
    ref=flight(q,a,a,0,1,at,'cylinder',128)
    referenceLine=u
    hit=ref.first!==null&&ref.first<u
    assert.equal(hit,side<0)
   }else if(type==='post'){
    start=after.pieces[0].q
    a=b=boot(dest.x-sign*(reachEnd+side*postOffset),dest.y)
    initialGap=sample(start.position,a).gap
    if(initialGap<=0)continue
    referenceFrame=bounce.lo
    ref=flight(bounce.q,a,b,bounce.lo,bounce.hi,at,'cylinder',192)
    hit=ref.first!==null&&ref.closing>1e-6
    assert.equal(hit,side<0)
   }else{
    const lateral=BR+Math.sqrt(R*R-(z+R-H)**2)+side*(.002+.001*r())
    const raw=mirror(ball(.12,lateral,z,-30,0,-down/3,0,spin,spin*.5),sign)
    const speed=.8*sign
    const before=flight(raw,boot(),boot(speed*DT),0,1,at,'cylinder',192)
    originalTime=before.first===null?null:before.first*DT
    off=.0002+.0015*r()
    a=boot(off*speed);b=boot((off+DT)*speed);start=at(raw,off)
    ref=flight(start,a,b,0,1,at,'cylinder',192)
    hit=ref.first!==null&&ref.closing>1e-6
   }
   const data={seed,sign,type,side,hit,referenceFrame,referenceLine,initialGap,originalTime,off,u:ref.first,q:start,a,b}
   for(const name of names){
    const person=player(sign),m=trialMeter(24)
    const args=[start,[person],[command(person)],{start:[a],end:[b],spent:new Set(),ankles:new Map()},0]
    let out,err
    try{out=play(api.info[name],args,0,m).out}catch(e){err=e.message}
    const h=m.loads[0],when=out?.frameHits?.[0]?.fraction
    const dt=hit&&h?(h.u-ref.first)*DT:null
    const lineFirst=out?.exit?.kind==='goal'&&!h
    const phaseMatch=type==='phase'?(originalTime!==null)===hit:null
    const phaseShift=type==='phase'&&h&&originalTime!==null?off+DT*h.u-originalTime:null
    const wrong=hit!==!!h||type==='line'&&!hit&&!lineFirst||type==='post'&&(!when||Math.abs(when-referenceFrame)>1e-9||h&&h.u<=when)
    const item={...data,name,wrong:!!wrong,err,phaseMatch,phaseShift,dt,raw:m.loads.length,got:h?.u,firstGap:h?.gap,
       timeError:dt!==null&&Math.abs(dt)>1e-8,frame:when,exit:out?.exit,summary:m.summary()}
    rows.push(item);details.push({...item,ref,groups:m.groups,frames:out?.frameHits})
   }
 }
}
save(label+'-edges.json',rows);saveRaw(label+'-edges-raw',details)
for(const name of names)for(const type of ['line','post','phase']){
 const p=rows.filter(t=>t.name===name&&t.type===type),count=f=>p.filter(f).length
 console.log(name,type,'n,expected,wrong,time,early,guard,phaseDiff,max shift us',p.length,count(t=>t.hit),count(t=>t.wrong),count(t=>t.timeError),count(t=>t.summary.early),count(t=>t.err),count(t=>t.phaseMatch===false),(1e6*Math.max(...p.map(t=>Math.abs(t.phaseShift??0)))).toFixed(4))
}
