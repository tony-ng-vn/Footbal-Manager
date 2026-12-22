// Adapted from the owner's historical audit sampler with frame and identity checks.
import {match,reference} from './src/eleven/match.ts'
import {createHash} from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
let [seed,mode='base']=process.argv.slice(2);seed=+seed
let c=reference(seed),[a,b]=c.teams
if(mode==='swap')[a.plan,b.plan]=[b.plan,a.plan]
if(mode==='flip') c.homeDirection=-1
if(mode==='same')b.plan=structuredClone(a.plan)
let start=performance.now(),prev,last,events=[],changes=[],wait=0,still=0,chain=[],data={seed,mode,live:0,control:[0,0],last:[0,0],near:[0,0],wait:[0,0],still:[0,0],maxZ:[0,0],maxV:[0,0],through:[],reverse:[],dist:[],top:[],zone:[0,0,0,0],touches:0,run:[0,0],width:[0,0],depth:[0,0],backRun:0}
const mx=(k,v,t)=>{if(v>data[k][0])data[k]=[v,t]}
let paths=[]
const frameHash=createHash("sha256")
let ids=[], boundary=0, samples=0, firstPeriod=0, secondPeriod=0, frameHits=0, maxGap=0, maxGapEnd=null
let lastAny

for(let s of match(c)){
 let f=s.frame,t=f.tick/20,B=f.ball,P=f.players
 if(!Number.isFinite(B.x+B.y+B.z)||P.length!==22) throw Error('invalid')
 assert.equal(f.tick,samples++)
 if (s.period===1) firstPeriod++; else if (s.period===2) secondPeriod++; else throw new Error("period")
 if(!ids.length) { ids=P.map(p=>p.id); assert.equal(new Set(ids).size,22) }
 if (s.halfEnd) boundary++
 frameHits+=s.frameHits?.length??0
 if (f.boots.length!==22 || f.intents.length!==22) throw new Error("roster")
 for (let i=0;i<22;i++) {
   const p=P[i],b=f.boots[i]
   if (p.id!==ids[i] || !Number.isFinite(p.x+p.y+p.vx+p.vy+p.facing+b.x+b.y+b.swing+b.phase)) throw Error("invalid ordered actor state "+[p.id,f.tick])
 }
 // All frames in the published stream including decisions and boot positions.
 frameHash.update(JSON.stringify([s.period,s.halfEnd,f,s.frameHits])).update("\n")
 if (!f.restart && lastAny && !s.halfEnd && !lastAny.restart) {
   const jump=Math.hypot(B.x-lastAny.ball.x,B.y-lastAny.ball.y,B.z-lastAny.ball.z)
   if (jump>maxGap){maxGap=jump;maxGapEnd=t}
 }
 lastAny=f
 events.push(...s.events);changes.push(...s.changes)
 if(s.halfEnd) {last=prev=undefined}
 for(let e of s.events) if(['strike','touch'].includes(e.kind)){last=e.team;chain.push(e);data.touches++;while(chain[0].time<e.time-.1)chain.shift();mx('run',chain.length,e.time)}
 mx('wait',wait=f.restart?wait+.05:0,t)
 if(!f.restart){
 data.live++
 if(f.control)data.control[+f.control.startsWith('away')]++
 if(last!=null)data.last[last]++
 let near=Infinity,team
 for(let [i,p] of P.entries()){
 if(!Number.isFinite(p.x+p.y+p.vx+p.vy+p.facing))throw Error('bad player')
 let d=Math.hypot(B.x-p.x,B.y-p.y),v=Math.hypot(p.vx,p.vy)
 if(d<near){team=p.team;near=d}
 data.top[i]=Math.max(data.top[i]||0,v)
 if(!p.keeper){data.zone[v<2?0:v<4?1:v<5.95?2:3]++;if(v>4&&(p.vx*Math.cos(p.facing)+p.vy*Math.sin(p.facing))<-.7*v)data.backRun++}
 if(prev&&!prev.restart){
 let q=prev.players[i],step=Math.hypot(p.x-q.x,p.y-q.y)
 data.dist[i]=(data.dist[i]||0)+step
 if(d<.21&&B.z<.12&&p.keeper)data.through.push([t,p.id,d,B.x,B.y,p.x,p.y])
 if(Math.hypot(p.vx-q.vx,p.vy-q.vy)>4)data.reverse.push([t,p.id,p.vx,p.vy,q.vx,q.vy])
 }
 }
 data.near[team]++
 if(f.tick%20===0){for(let k of [0,1]){let O=P.filter(p=>p.team===k&&!p.keeper);let span=axis=>Math.max(...O.map(p=>p[axis]))-Math.min(...O.map(p=>p[axis]));data.width[k]+=span('y');data.depth[k]+=span('x')};paths.push([t,B.x,B.y,...P.flatMap(p=>[p.x,p.y])])}
 mx('maxZ',B.z,t)
 if(prev&&!prev.restart){let d=Math.hypot(B.x-prev.ball.x,B.y-prev.ball.y);mx('maxV',d*20,t);mx('still',still=d<.0005?still+.05:0,t)}else still=0
 }else still=0
 prev=f
}
function hash(o){return createHash('sha256').update(JSON.stringify(o)).digest('hex')}
Object.assign(data,{elapsed:(performance.now()-start)/1000,samples:paths.length,score:prev.score,tick:prev.tick,eventHash:hash(events),finalHash:hash(prev),coachHash:hash(changes),counts:events.reduce((o,e)=>{let k=e.kind==='strike'?e.action:e.kind+(e.restart?'-'+e.restart:'');o[k]??=[0,0];o[k][e.team]++;return o},{}),events:events.length})

assert.equal(samples,108001)
assert.equal(boundary,1)
assert.equal(firstPeriod,54000)
assert.equal(secondPeriod,54001)
assert.deepEqual(data.score,data.counts.goal??[0,0])
assert.equal(data.tick,108000)
for (let i=0;i<events.length;i++) {
 const e=events[i]
 assert.ok(i===0||e.time+1e-9>=events[i-1].time)
 assert.ok(Number.isFinite(e.time+e.position.x+e.position.y+(e.speed??0)))
}
const extra={frameHash:frameHash.digest('hex'),samples,boundary,frameHits,maxGap,maxGapEnd,peakNativeMiB:process.resourceUsage().maxRSS/1024}
for(const [name,val] of Object.entries({summary:data,extra,changes,paths,events})){
 const bytes=Buffer.from(JSON.stringify(val))
 if(name==="events"||name==="paths")writeFileSync(name+".json.gz",gzipSync(bytes,{level:3}),{flag:"wx"})
 else writeFileSync(name+".json",bytes,{flag:"wx"})
}
console.log(seed,data.score,extra.frameHash.slice(0,12),data.elapsed)
