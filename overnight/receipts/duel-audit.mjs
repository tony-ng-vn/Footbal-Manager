// Validate the new double-runner tapes from the baseline physics and clocks alone.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(execFileSync('git',['diff','--name-only','HEAD','--','src/physics'],{encoding:'utf8'}),'')
const src=pathToFileURL(process.cwd()+'/src/physics/')
const {advance}=await import(new URL('motion.ts',src))
const {impact}=await import(new URL('strike.ts',src))
const root=fileURLToPath(new URL('.',import.meta.url))
const bytes=readFileSync(root+'../encounter/replay/clips.jsonl.gz')
const sha=createHash('sha256').update(bytes).digest('hex')
const clips=gunzipSync(bytes).toString().trim().split('\n').map(JSON.parse)
const xyz=['x','y','z']
const dist=(a,b)=>Math.hypot(...xyz.map(s=>a[s]-b[s]))
const err=(a,b)=>Math.max(...['position','velocity','spin'].map(k=>dist(a[k],b[k])))
const H=1/120
const env={surface:'dry',wind:{x:0,y:0,z:0}}
const results={}
let maxPose=0,maxBall=0,maxAt=0,maxFoot=0,sighted=0,active=0,sampled=0,contacts=0
for (const c of clips){
 assert.equal(c.hz,120);assert.equal(c.sightHz,20)
 const limit=Math.min(c.credibleUntil,c.stop?.time??Infinity,c.invalid?.time??Infinity)
 assert.equal(limit,c.credibleUntil)
 const check=structuredClone(c.frames[0].ball)
 const seen={},matches=[]
 for(const p of c.players){
  const f=p.config
  let n=0
  for(const o of p.observations){
   if(!o.sighting||o.time>=limit)continue
   const {age,x,y}=o.sighting
   const idx=Math.round((o.time-age)*120)
   assert.equal(idx%6,0);assert.ok(idx>=0);assert.equal(Math.round(o.time*20),o.tick)
   const b=c.frames[idx].ball
   const world=[f.x+x*Math.cos(f.angle)-y*Math.sin(f.angle), f.y+x*Math.sin(f.angle)+y*Math.cos(f.angle)]
   const gap=Math.hypot(world[0]-b.position.x,world[1]-b.position.y)
   maxPose=Math.max(gap,maxPose);assert.ok(gap<1e-10)
   sighted++;n++
  }
  if(p.exit)assert.ok(['go','decline'].includes(p.exit.choice))
  seen[f.id]=[p.exit?.choice,p.exit?.tick,n]
 }
 for (let k=0;k<c.frames.length-1;k++){
   if(k*H>limit-1e-12)break
   const a=c.frames[k],b=c.frames[k+1]
   const residuals=[...c.hits.map(x=>[x,true]),...c.rejected.map(x=>[x,false])].filter(x=>x[0].k===k)
   const upper=Math.min(1,limit/H-k)
   assert.ok(residuals.length<=1)
   let start=0
   for (const [e,powered] of residuals){
     if(e.fraction>=upper+1e-9)continue
     const j=a.poses.findIndex(p=>p.id===e.player)
     assert.ok(j>=0)
     const key=e.side==='Left'?0:1
     const [l,r]=[a,b].map(f=>f.poses[j].boots[key][e.part])
     const v={};for(const ax of xyz)v[ax]=(r[ax]-l[ax])/H
     const dv=dist(v,e.velocity);assert.ok(dv<1e-7);maxFoot=Math.max(maxFoot,dv)
     advance(check,env,e.fraction*H)
     const pos={};for(const ax of xyz)pos[ax]=l[ax]*(1-e.fraction)+r[ax]*e.fraction
     const gap=dist({...check.position,z:check.position.z+.11},pos)-.165
     maxAt=Math.max(maxAt,Math.abs(gap))
     const before=err(check,e.incident)
     const yes=impact(check,v,e.normal)
     assert.equal(yes,powered)
     const after=err(check,e.outgoing)
     assert.ok(before<1e-7&&after<1e-7)
     assert.ok(Math.abs((k+e.fraction)*H-e.time)<1e-9)
     start=e.fraction
     if(yes){matches.push([e.player,e.time,e.side,e.part,gap]);contacts++}
   }
   if (upper<1-1e-10)break
   advance(check,env,(1-start)*H)
   const er=err(check,b.ball)
   assert.ok(er<1e-6,c.name+' clock '+k+' '+er)
   maxBall=Math.max(maxBall,er);sampled++
 }
 results[c.name]={limit,seen,matches}
 active+=Number(c.players.length===2)
}
const find=name=>clips.find(c=>c.name===name)
function compare(tag,ch){
 const a=find(tag),b=find(ch)
 const n=Math.min(a.frames.length,b.frames.length)
 const cut=(test)=>{for(let i=0;i<n;i++)if(test(a.frames[i],b.frames[i]))return i;return null}
 const diff=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
 const bf=(b,i)=>Object.fromEntries(b.poses.map(x=>[x.id,x]))
 const actors=a.players.map(x=>x.config.id).filter(id=>b.players.some(y=>y.config.id===id))
 return {a:tag,b:ch,firstBall:cut((x,y)=>diff(x.ball,y.ball)),
   firstMotion:actors.map(id=>[id,cut((x,y)=>diff(bf(x)[id],bf(y)[id]))]),
   firstBoot:actors.map(id=>[id,cut((x,y)=>diff(bf(x)[id].boots,bf(y)[id].boots))]),
   config:actors.map(id=>{const [q,r]=[a,b].map(c=>c.players.find(p=>p.config.id===id).config)
        return [id,Object.keys({...q,...r}).filter(k=>q[k]!==r[k]).map(k=>[k,q[k],r[k]])]})}
}
const pairs=[compare('return-Right-active','return-Right-lag'),compare('return-Right-active','return-Right-clear'),
 compare('9868102-Right-active','9868102-Right-stride'),compare('9868102-Right-active','9868102-Right-solo')]
for(const p of pairs){
 const original=find(p.a),other=find(p.b)
 assert.deepEqual(original.start,other.start)
 assert.equal(p.firstBoot[0][1],null)
 const hit=original.hits.find(h=>h.player==='away-8')
 assert.equal(p.firstBall,hit.k+1)
 if(p.firstBoot[1])assert.ok(p.firstBoot[1][1]<p.firstBall)
 assert.ok(original.credibleUntil>hit.time&&other.credibleUntil>hit.time)
 assert.equal(original.players[1].exit.choice,'go')
 if(other.players.length>1) assert.equal(other.players[1].exit.choice,'decline')
}
const summary={sha,clips:clips.length,active,sampled,sighted,contacts,maxBall,maxFoot,maxPose,maxAt}
console.log(summary,pairs.map(q=>[q.b,q.firstBall,q.firstBoot]))
writeFileSync(root+'duel-audit-'+(process.argv[2]??'dev')+'.json',JSON.stringify({summary,pairs,results},null,2),{flag:'wx'})
