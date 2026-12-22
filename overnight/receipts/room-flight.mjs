// Measurement only. Reconstruct a delivery from the first true state after release.
// A whole free step uses the same field, frame, contact module and ground path as an ordinary match.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {registerHooks} from 'node:module'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(execFileSync('git',['diff','--name-only','HEAD','--','src'],{encoding:'utf8'}),'')
const src=pathToFileURL(process.cwd()+'/src/').href, here=fileURLToPath(new URL('.',import.meta.url))
const seed=+process.argv[2],out=here+'room-flight-'+seed+'.json'
assert.ok(!existsSync(out))
const z=readFileSync(here+'run-cues'+seed+'.json.gz')
const {reads,digest}=JSON.parse(gunzipSync(z).toString())
const history=JSON.parse(readFileSync(here+'run-sim'+seed+'.json','utf8'))
assert.equal(createHash('sha256').update(z).digest('hex'),history.sha256)
const keep=new Set(reads.map(r=>r.k+1))
const copies=new Map()
let edits=0
globalThis.__roomRead=(t,s)=>{if(keep.has(t)) copies.set(t,structuredClone(s))}
const path=src+'eleven/match.ts'
registerHooks({load(url,ctx,next){
 const a=next(url,ctx)
 if(url!==path)return a
 const needle='before(state) {'
 const s=readFileSync(fileURLToPath(url),'utf8')
 assert.equal(s.split(needle).length,2);edits++
 return {...a,source:s.replace(needle,needle+' globalThis.__roomRead(state.tick,state.ball);')}
}})
const {match,reference}=await import(path)
const {stepBall}=await import(src+'small-match/rules/contact.ts')
const {advance}=await import(src+'small-match/turf.ts')
const {DT}=await import(src+'physics/types.ts')
const events=[],sampled=[],film=[]
const config=reference(seed)
const xy=p=>[p.x,p.y], norm=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
for (const s of match(config,{seconds:300})) {
  events.push(...s.events)
  const f=s.frame
  sampled.push(xy(f.ball))
  if(seed===83167 && f.tick>=864 && f.tick<=910) {
    const player=f.players.findIndex(p=>p.id==='home-7')
    film.push({tick:f.tick,ball:xy(f.ball),target:xy(f.intents[player].target),action:f.intents[player].action,
      boot:xy(f.boots[player]),players:f.players.map(p=>[p.id,p.team,p.x,p.y,p.facing])})
  }
}
assert.equal(createHash('sha256').update(JSON.stringify(events)).digest('hex'),digest)
assert.equal(edits,1)
assert.equal(keep.size,copies.size)
const env={surface:'dry',wind:{x:0,y:0,z:0}}
const feet={start:[],end:[],spent:new Set()}
const maxP=10, maxSub=120*maxP
function measure(r){
 const begin=6*(r.k+1),u=norm(r.start,r.end),rx=r.launch.receiver
 const d=r.end.map((x,i)=>(x-r.start[i])/u)
 const split=pos=>[(pos[0]-rx[0])*d[0]+(pos[1]-rx[1])*d[1],(pos[1]-rx[1])*d[0]-(pos[0]-rx[0])*d[1]]
 const recorded=split(r.end)
 const line=t=>[t.position.x,t.position.y]
 const team=+r.passer.startsWith('away')
 const f0=copies.get(r.k+1)
 let b=structuredClone(f0),minDist=Infinity,first=null,trace=null,replayed=null,stop=null,oneGap=0,checks=0,span=0
 assert.ok(split(line(b))[0]<0,'Plane already reached')
 if(seed===83167&&r.k===872)trace=[]
 for(let j=0;j<maxSub;j++){
   const k=j+begin,t=k*DT
   if(t<=r.time+1e-12 && k%6===0){
      oneGap=Math.max(oneGap,norm(sampled[k/6],line(b)))
      checks++
   }
   const at=h=>{const q=structuredClone(b);advance(q,env,h);return q}
   if(replayed===null && t+DT>=r.time-1e-11){
     assert.ok(r.time>=t-1e-10)
     const touch=at(Math.max(0,r.time-t))
     replayed=norm(line(touch),r.end)
   }
   const here=line(b)
   if(trace&&k%6===0)trace.push([k/120,...here])
   minDist=Math.min(minDist,norm(here,rx))
   const next=stepBall(b,[],[],feet,team,undefined,config.pitch,config.homeDirection)
   assert.equal(next.contacts.length,0)
   if(next.frameHits?.length){stop='frame';break}
   const later=line(next.ball),l=split(here),m=split(later)
   const vx=later[0]-here[0],vy=later[1]-here[1]
   const square=vx*vx+vy*vy
   if(square>1e-16){
     const h=Math.min(1,Math.max(0,((rx[0]-here[0])*vx+(rx[1]-here[1])*vy)/square))
     minDist=Math.min(minDist,norm([here[0]+h*vx,here[1]+h*vy],rx))
   }
   if(!first && m[0]>=0){
     let lo=0,hi=next.exit?DT*next.exit.fraction:DT
     for(let bisection=0;bisection<35;bisection++){
       const mid=(lo+hi)/2
       if(split(line(at(mid)))[0]<0)lo=mid
       else hi=mid
     }
     const q=at(hi)
     assert.ok(Math.abs(split(line(q))[0])<.0001)
     first={time:t+hi,x:q.position.x,y:q.position.y,z:q.position.z,
       lateral:split(line(q))[1],speed:Math.hypot(q.velocity.x,q.velocity.y),wait:t+hi-r.time}
   }
   span=m[0]
   b=next.ball
   if(next.exit){stop='boundary';break}
   if(Math.hypot(b.velocity.x,b.velocity.y,b.velocity.z)<1e-6 && b.position.z===0){stop='stopped';break}
   if(first && m[0]>=1 && t>r.time){stop='through';break}
 }
 if(!stop)stop='ten seconds'
 return {actor:r.actor,release:r.release,time:r.time,lead:recorded[0],lateral:recorded[1],minDist,plane:first,span,stop,oneGap,checks,replayed,
   expected:r.actor===r.launch.named,trace}
}
const data=reads.map(measure)
const bad=data.filter(r=>r.replayed===null||r.replayed>=1e-4||r.oneGap>=1e-4)
if(bad.length)console.error('Divergence',bad.length,JSON.stringify(bad[0]).slice(0,406))
assert.equal(bad.length,0)
const summary={seed,digest,count:data.length,plane:data.filter(r=>r.plane).length,subMillimetre:Math.max(...data.map(r=>r.replayed)),
           maxGap:Math.max(...data.map(r=>r.oneGap)),checked:data.reduce((s,q)=>s+q.checks,0)}
console.log(summary)
writeFileSync(out,JSON.stringify({summary,data,film},null,1),{flag:'wx'})
