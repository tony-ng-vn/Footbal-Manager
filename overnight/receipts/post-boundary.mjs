// Remove a single early return on an isolated copy and let the game answer.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
const root=process.cwd()
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(git('diff','--name-only','HEAD','--','src'),'')
const path=s=>pathToFileURL(root+'/src/'+s+'.ts')
const D=fileURLToPath(new URL('.',import.meta.url))
const sha=v=>createHash('sha256').update(v).digest('hex')
const signature=sha(readFileSync(fileURLToPath(import.meta.url)))
let gate=null,hooks=0
globalThis.__postOnly=(t,id)=>{
 if(!gate||gate.id!==id||gate.t!==t)return true
 gate.trigger++
 return false
}
registerHooks({load(url,c,next){
 const a=next(url,c)
 if(url!==path('small-match/player').href)return a
 const s=readFileSync(fileURLToPath(url),'utf8')
 const key="return { action: 'hold', facing: bearing, target: { x: self.x, y: self.y }, swing: 0,"
 assert.equal(s.split(key).length,2)
 hooks++
 return {...a,source:s.replace(key,'if (globalThis.__postOnly(tick,self.id)) '+key)}
}})
const {match,reference}=await import(path('eleven/match'))
assert.equal(hooks,1)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const seeds=process.argv.slice(2).map(Number)
assert.ok(seeds.length>=1&&seeds.length<=3)
function run(e,probe){
 const m=e.source.label
 const at=e.t+1
 const id=m.actor
 let sense,initial
 gate=probe?{id,t:at,trigger:0}:null
 function observe(b,i){if(b.tick===at&&b.self.id===id){sense=sha(JSON.stringify(b));initial=i}}
 const prefix=createHash('sha256'),stream=createHash('sha256'),out=[],events=[],bodies=[]
 const stop=at+60
 for(const obj of match(reference(m.seed),{seconds:stop/20,observe})){
   const f=obj.frame
   const data=JSON.stringify(obj)
   stream.update(data)
   if(f.tick<at){prefix.update(data);continue}
   const k=f.players.findIndex(p=>p.id===id)
   if(f.tick===at){
     const reduced=structuredClone(obj)
     reduced.frame.intents[k]=null
     prefix.update(JSON.stringify(reduced))
   }
   events.push(...obj.events)
   const p=f.players[k],b=f.ball,i=f.intents[k]
   if(!probe){
     const w=e.frames.find(a=>a.at===f.tick)
     if(w){
       assert.deepEqual(w.ball,b);assert.deepEqual(w.foot,f.boots[k])
       // An absent aim in the saved JSON is a present undefined aim in copyIntent.
       const command={...i}
       if(command.aim===undefined)delete command.aim
       assert.deepEqual(w.pose,command)
       assert.equal(dist(p,w),0)
     }
   }
   bodies.push([p.x,p.y,p.vx,p.vy,b.x,b.y,i.action])
   out.push({tick:f.tick,pos:{x:p.x,y:p.y},speed:p.speed,ball:b,action:i.action,hold:i.reason==='Recover balance after contact.'})
 }
 const incoming=events.find(c=>c.time===m.time&&c.player===id)
 assert.ok(incoming);assert.equal(incoming.kind,'touch')
 assert.ok(sense&&initial)
 assert.equal(out.length,61)
 const points=[]
 for(let j=0;j<6;j++){
   const k=(m.time+.2*(1+j))*20-at
   const i=Math.floor(k),f=k-i
   const calc=(a,b)=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f})
   points.push({actor:calc(out[i].pos,out[i+1].pos),ball:calc(out[i].ball,out[i+1].ball)})
 }
 const gap=Math.max(...points.map(w=>dist(w.actor,w.ball)))
 const a=points[0],b=points[5]
 const len=dist(a.actor,b.actor)
 const ball=dist(a.ball,b.ball)
 const inLine=(b.actor.x-a.actor.x)*(b.ball.x-a.ball.x)+(b.actor.y-a.actor.y)*(b.ball.y-a.ball.y)>0
 if(!probe){
   assert.ok(Math.abs(e.source.run-len)<1e-8)
   assert.ok(Math.abs(e.source.near-gap)<1e-8)
 }
 const later=events.filter(c=>c.time>m.time+1e-9&&c.time<=m.time+3+1e-9&&c.kind!=='control')
 const pivotal=later.find(c=>c.player!==id||c.kind!=='touch')
 const team=+id.startsWith('away')
 const decision=!pivotal?'unresolved':!['strike','touch'].includes(pivotal.kind)?'break':pivotal.player===id?'own strike':pivotal.team===team?'teammate':'opponent'
 return {gate:gate?.trigger??0,sense,prefix:prefix.digest('hex'),stream:stream.digest('hex'),incoming,initial,len,ball,gap,
  together:len>=2&&ball>=2&&gap<=1.5&&inLine,decision,pivotal,events:later,first:bodies[1],hold24:out.slice(0,24).filter(v=>v.hold).length,small:out.slice(0,25)}
}
for(const seed of seeds){
 const start=performance.now()
 const name=D+'post-boundary-'+seed+'.json'
 assert.ok(!existsSync(name))
 const raw=readFileSync(D+'post-'+seed+'.json.gz')
 const rows=JSON.parse(gunzipSync(raw)).episodes.sort((x,y)=>x.t-y.t).slice(0,3)
 const pairs=[]
 for(let i=0;i<rows.length;i++){
   const r=rows[i]
   const a=run(r,false),b=run(r,true)
   for(const key of ['sense','incoming','prefix'])assert.deepEqual(a[key],b[key])
   const held=a.initial.reason==='Recover balance after contact.'
   assert.equal(b.gate,+held)
   if(!held)assert.equal(a.stream,b.stream)
   if(seed===83167&&i===0){assert.ok(held);assert.deepEqual(b,run(r,true))}
   pairs.push({id:r.source.label,at:r.t+1,held,original:a,other:b})
 }
 writeFileSync(name,JSON.stringify({signature,input:sha(raw),pairs})+'\n',{flag:'wx'})
 console.log(seed,Math.round(performance.now()-start),pairs.map(c=>[c.held,c.original.initial.action,c.other.initial.action,c.original.decision,c.other.decision]))
}
