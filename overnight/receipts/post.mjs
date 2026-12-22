// Whole-actor observer. No changes to what the players see, choose or do.
import {pathToFileURL,fileURLToPath} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=process.cwd()
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(git('diff','--name-only','HEAD','--','src'),'')
const {match,reference}=await import(pathToFileURL(root+'/src/eleven/match.ts'))
const D=fileURLToPath(new URL('.',import.meta.url))
const sha=v=>createHash('sha256').update(v).digest('hex')
const signature=sha(readFileSync(fileURLToPath(import.meta.url)))
const seeds=process.argv.slice(2).map(Number)
assert.ok(seeds.length>=1&&seeds.length<=3)
const dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
for(const seed of seeds){
 const start=performance.now()
 assert.ok([83167,2201,2202,2203,2204,2205].includes(seed))
 const target=D+'post-'+seed+'.json.gz'
 assert.ok(!existsSync(target))
 const file=readFileSync(D+'after-sim-'+seed+'.json.gz')
 const before=JSON.parse(gunzipSync(file))
 const plan=new Map(),events=[],episodes=[]
 for(const r of before.rows){
  const {time,actor}=r.label
  const t=Math.floor(time*20+1e-9)
  const rec={source:r,t,frames:[],events:[]}
  episodes.push(rec)
  for(let k=t-16;k<=t+32;k++){
    const bucket=plan.get(k)??new Map()
    if(!bucket.has(actor))bucket.set(actor,[])
    bucket.get(actor).push(rec)
    plan.set(k,bucket)
  }
 }
 const witness=new Map()
 const observe=(b,i)=>{
   if(!plan.get(b.tick)?.has(b.self.id))return
   assert.ok(!witness.has(b.self.id))
   witness.set(b.self.id,{request:i,sense:{self:b.self,ball:b.ball??null,felt:!!b.justTouched,
     inRecovery:!!b.recovering,rival:b.others.filter(q=>q.team!==b.self.team).sort((u,v)=>dist(u,b.self)-dist(v,b.self)).slice(0,2)}})
 }
 for(const obj of match(reference(seed),{seconds:300,observe})){
   const f=obj.frame
   events.push(...obj.events)
   const group=plan.get(f.tick)
   if(!group){assert.equal(witness.size,0);continue}
   for(const [id,rows] of group){
     const i=f.players.findIndex(p=>p.id===id)
     assert.ok(i>=0)
     const self=f.players[i],body=f.boots[i]
     const seen=witness.get(id)
     assert.ok(seen)
     assert.deepEqual(seen.request,f.intents[i])
     assert.equal(dist(self,seen.sense.self),0)
     const opponents=f.players.filter(q=>q.team!==self.team).sort((u,v)=>dist(u,self)-dist(v,self))
     const nearest=f.players.filter(q=>q.id!==id).sort((u,v)=>dist(u,self)-dist(v,self))[0]
     const item={at:f.tick,id,x:self.x,y:self.y,vx:self.vx,vy:self.vy,facing:self.facing,foot:body,ball:f.ball,
        pose:seen.request,observation:seen.sense,restart:f.restart?.kind??null,
        opponent:opponents[0],other:nearest.id,clearance:dist(nearest,self)-.64}
     for(const r of rows)r.frames.push(item)
   }
   witness.clear()
 }
 const stream=sha(JSON.stringify(events))
 assert.equal(stream,before.digest)
 for(const e of episodes){
   const {time,actor}=e.source.label
   const hit=events.find(q=>q.time===time&&q.player===actor&&(q.kind==='touch'||q.kind==='strike'))
   assert.ok(hit)
   assert.equal(hit.decisionTick,e.t)
   assert.equal(e.frames[16].at,e.t)
   assert.equal(e.frames[16].pose.action,hit.action)
   for(let i=0;i<e.frames.length;i++)assert.equal(e.frames[i].at,e.t-16+i)
   e.events=events.filter(q=>q.time>=e.t/20-.8-1e-9&&q.time<=time+1.55)
 }
 const compressed=gzipSync(JSON.stringify({seed,signature,stream,basis:sha(file),episodes}))
 writeFileSync(target,compressed,{flag:'wx'})
 console.log(seed,events.length,episodes.length,stream.slice(0,10),compressed.length,Math.round(performance.now()-start))
}
