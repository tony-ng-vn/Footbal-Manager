// Capture the unaltered guard by reading just before dispatch. Never allow an extra solve.
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {url,sha,read,DT,inject,v,ball} from '../lab.mjs'
import {variant,hashes,plain,tapped,trace,caller,travel,D} from './trace.mjs'
import {crossing} from './crossing.mjs'
import {setup,f,normalize} from './controls.mjs'
const data=JSON.parse(read('caller/pressure-'+variant+'.json'))
const next=(s,needle,extra)=>{assert.equal(s.split(needle).length,2);return s.replace(needle,extra+'\n    '+needle)}
const id=url('src/small-match/rules/contact.ts')+'?incident-archive'
const target="if (++impacts > 24) throw new Error('Boot contact did not converge within the physics step')"
let observed=next(caller,target,'globalThis.capturePressure.pre(ball,elapsed,remaining,first,start,end,players,hit.constraints)')
observed=next(observed,'const resolved = resolve(hit, incident, players, field, result.frameHits)','globalThis.capturePressure.loaded(incident, hit.constraints)')
observed=next(observed,'if (stopAfter?.(contacts.slice(firstContact), result.frameHits))','globalThis.capturePressure.done(ball,resolved.impulses,start,end)')
assert.equal(observed.split(target).length,2)
const unload=inject('',(u)=>u===id?{shortCircuit:true,format:'module-typescript',source:observed}:undefined)
const archived=(await import(id)).stepBall
unload()
function call(step,args,cb){
 try{return {result:step(...structuredClone(args),undefined,undefined,1,cb)}}
 catch(e){assert.equal(e.message,'Boot contact did not converge within the physics step');return {error:e.message}}
}
const reports={}
for(const [style,speed,gapMM] of [['two',4,30],['third',2,12]]){
 const start=ball(v(-speed*1.5));start.position.z=.005
 const feet=[f(-D,0,0,speed),f(D+gapMM/1000,0,0,-speed,0,Math.PI,'B')]
 if(style==='third')feet.push(f(0,-D-5*DT*.8,0,0,5,Math.PI/2,'C'))
 const args=setup(start,feet,1,false)
 const saved=data.rows.find(x=>x.speed===speed&&x.gapMM===gapMM&&x.ratio===1.5&&x.style===style)
 assert.equal(saved.entry,sha(args))
 const groups=[],callbacks=[],attempts=[]
 const official=call(plain,args)
 if(saved.hash)assert.equal(sha(official.result),saved.hash)
 assert.equal(official.error,saved.fault)
 const normal=call(plain,args,(touches)=>{callbacks.push(structuredClone(touches));return false})
 assert.deepEqual(normal,official)
 const rec=trace(0,{subdivisions:32})
 const seen=call((...a)=>rec.trace.run(0,tapped,...a),args)
 assert.deepEqual(seen,official)
 globalThis.capturePressure={
  pre(q,lo,remaining,first,start,end,ps,cs){
   const hi=lo+remaining*first
   const incident=travel(q,first*remaining*DT)
   const boots=start.map((a,i)=>{
    const b=end[i],vx=(b.x-a.x)/DT,vy=(b.y-a.y)/DT
    const x=a.x+(b.x-a.x)*hi,y=a.y+(b.y-a.y)*hi
    const dx=incident.position.x-x,dy=incident.position.y-y,d=Math.hypot(dx,dy)
    const closing=((vx-incident.velocity.x)*dx+(vy-incident.velocity.y)*dy)/d
    return {id:ps[i].id,x,y,vx,vy,gap:d-D,closing}
   })
   attempts.push(structuredClone({number:attempts.length+1,from:lo,u:hi,time:hi*DT,remaining:(1-hi)*DT,
     prior:q,incident,boots,start,end,trigger:cs.map(c=>({id:ps[c.index].id,...c,root:crossing({q,lo,hi,start,end},c.index,travel,D,DT)}))}))
  },
  loaded(incident,cs){const g=attempts.at(-1);assert.deepEqual(g.incident,incident);g.constraints=structuredClone(cs)},
  done(b,impulses,start,end){const g=attempts.at(-1);g.accepted=true;g.after=structuredClone(b);g.applied=structuredClone(impulses);g.startAfter=structuredClone(start);g.endAfter=structuredClone(end);groups.push(g)}
 }
 const logged=call(archived,args)
 assert.deepEqual(logged,official)
 assert.equal(groups.length,callbacks.length)
 assert.equal(groups.length,rec.groups.length)
 assert.equal(attempts.length,groups.length+(saved.fault?1:0))
 for(let i=0;i<groups.length;i++){
   const g=groups[i],t=rec.groups[i]
   assert.equal(g.u,t.u)
   assert.deepEqual(g.incident,t.incident)
   assert.deepEqual(g.incident,callbacks[i][0].incident)
   assert.equal(g.u,callbacks[i][0].fraction)
   if(i)assert(g.u>groups[i-1].u)
   g.callback=callbacks[i]
   g.impulses=t.loads
   g.unrounded=t.b
   g.work={deltaJoint:t.dK,ball:t.ballK,feet:t.footK,normal:t.normalWork,tangent:t.tangentWork}
 }
 const nextHit=attempts[groups.length]??null
 if(nextHit){
   assert.equal(groups.length,24)
   assert(!nextHit.accepted)
   assert(nextHit.u>groups.at(-1).u)
   assert(nextHit.u<1)
   assert(nextHit.trigger.every(c=>!c.root.unreached))
 }
 const equivalents=[]
 const strip=(cs,ps,sign)=>cs.map(hits=>hits.map(c=>[ps[c.index].id,c.kind,c.fraction,c.speed,
   ...[c.incident.position,c.incident.velocity,c.incident.spin].flatMap(p=>[p.x*sign,p.y*sign,p.z])]))
 const standard=sha(strip(callbacks,args[1],1))
 for(const [sign,reverse] of [[1,false],[1,true],[-1,false],[-1,true]]){
   const m=setup(start,feet,sign,reverse),hits=[]
   const status=call(plain,m,cs=>{hits.push(structuredClone(cs));return false})
   assert.equal(status.error,official.error)
   const key=sha(strip(hits,m[1],sign))
   assert.equal(key,standard)
   equivalents.push({sign,reverse,error:status.error,completed:hits.length,normalized:key})
 }
 const summary={style,variant,input:saved.entry,completed:groups.length,firstJoint:groups.find(g=>g.constraints.length>1)?.number??null,
  error:official.error,raw:callbacks.flat().length,finishedAt:groups.at(-1).time,attemptTime:nextHit?.time,
  remaining:nextHit?.remaining,upcoming:nextHit?.trigger.map(c=>c.id),minNextGap:nextHit&&Math.min(...nextHit.boots.map(b=>b.gap)),
  exactMirrors:equivalents.length,officialResult:official.result&&sha(official.result)}
 reports[style]={summary,hashes,inputs:args,groups,nextHit,equivalents,official}
 console.error(JSON.stringify(summary))
}
console.log(JSON.stringify(reports,(k,v)=>v instanceof Set?[...v]:v))
