// Forecast horizon measurement. No change to the checkout or to production decisions.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {execFileSync} from 'node:child_process'
const root=process.cwd(),d=fileURLToPath(new URL('.',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
const head='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),head)
assert.equal(git('diff','--name-only','HEAD','--','src'),'src/eleven/decisions.ts')
assert.equal(git('ls-files','--others','--exclude-standard','src'),'')
const p=d+'../line/decision.patch'
assert.equal(sha(readFileSync(p)),'ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87')
assert.equal(sha(readFileSync(root+'/src/eleven/decisions.ts')),'21a0d8be39919d7a858f3195fb6b52a7e27b178a694a3ae919dccfc98b94d4c3')
git('apply','--reverse','--check',p)
import {gunzipSync} from 'node:zlib'
const seed=Number(process.argv[2])
assert.ok([83167,2201,2203].includes(seed))
const outName=d+'rapid-'+seed+'.json'
const file=d+'full/line/'+seed+'/'
const load=f=>JSON.parse(readFileSync(file+f+'.json'))
const inputs=load('manifest'), passed=load('passed'), detail=load('summary')
assert.equal(inputs.manifest,sha(readFileSync(d+'full-line.json')))
const enc=gunzipSync(readFileSync(file+'events.json.gz'))
assert.equal(sha(enc),detail.eventHash)
const refEvents=JSON.parse(enc),end=Math.round(detail.maxV[1]*20)+1
if(process.argv.includes('--save'))assert.ok(!existsSync(outName))
const tick0=end-23,sub=tick0*6
const url=u=>pathToFileURL(root+'/src/'+u+'.ts').href
const triggers=[]
let observed=[],when=-1
globalThis.__at=s=>{when=s}
globalThis.__hit=(dt,v,w,im,q,a,b,ev,flags,original,cs,posts)=>{
 if(when<sub)return
 const rec=structuredClone({step:when,t:(when+dt)/120,dt,incident:v,raw:w,constraints:cs,posts:posts??null,
   impulses:im.map(z=>({...z,player:q[z.index],start:a[z.index],end:b[z.index],command:ev[z.index],spent:flags.has(z.index),ankle:original.get(z.index)??null}))})
 observed.push(rec)
}
registerHooks({load(u,options,next){
 const a=next(u,options)
 if(u!==url('small-match/engine')&&u!==url('small-match/rules/contact'))return a
 const s=readFileSync(fileURLToPath(u),'utf8')
 if(u===url('small-match/engine')){
   const key='const result = stepBall(ball, players, intents,'
   assert.equal(s.split(key).length,2)
   triggers.push('engine')
   return {...a,source:s.replace(key,'globalThis.__at(step); '+key)}
 }
 const key='ball = resolved.ball'
 assert.equal(s.split(key).length,2)
 triggers.push('contact')
 return {...a,source:s.replace(key,'globalThis.__hit(elapsed,incident,resolved.ball,resolved.impulses,players,start,end,intents,spent,ankles,hit.constraints,result.frameHits); '+key)}
}})
const {match,reference}=await import(url('eleven/match'))
const {impact}=await import(url('physics/strike'))
assert.equal(triggers.length,2)
const frames=[],events=[],changes=[]
for(const r of match(reference(seed),{seconds:end/20})){
 if(r.frame.tick>=tick0)frames.push(r.frame)
 events.push(...r.events);changes.push(...r.changes)
}
assert.equal(frames.length,24)
assert.equal(frames.at(-1).tick,end)
assert.deepEqual(JSON.parse(JSON.stringify(events)),refEvents.slice(0,events.length))
assert.ok(events.at(-1).time>=(end-6)/20&&(!refEvents[events.length]||refEvents[events.length].time>=end/20))
assert.deepEqual(JSON.parse(JSON.stringify(changes)),load('changes').slice(0,changes.length))
const mv=frames.at(-2).ball, pv=frames.at(-3).ball
const distance=20*Math.hypot(mv.x-pv.x,mv.y-pv.y)
assert.ok(Math.abs(distance-detail.maxV[0])<1e-10)
const close=events.filter(e=>e.time>=tick0/20&&['strike','touch'].includes(e.kind))
const delta=(b,a)=>({x:120*(b.x-a.x),y:120*(b.y-a.y),z:0})
const change=(x,foot,n)=>{
 const copy=structuredClone(x)
 const any=impact(copy,foot,n)
 return {any,v:copy.velocity,w:copy.spin}
}
let total=0
for(const q of observed){
 for(const k of q.impulses){
   const e=close[total++]
   assert.equal(e.player,k.player.id);assert.ok(Math.abs(e.time-q.t)<1e-9)
   assert.equal(e.decisionTick,Math.floor(q.step/6))
   assert.equal(e.kind,k.strike?'strike':'touch')
   const velocity=Object.values(q.raw.velocity).map(Math.fround)
   assert.ok(Math.abs(e.speed-Math.fround(Math.hypot(...velocity)))<.00001)
   k.event=e;k.marker=delta(k.end,k.start)
   if(!k.strike||q.impulses.length!==1||q.constraints.length!==1||q.posts?.length)continue
   const check=change(q.incident,k.foot,k.normal)
   assert.deepEqual(check.v,q.raw.velocity);assert.deepEqual(check.w,q.raw.spin)
   const rest={position:q.incident.position,velocity:{x:0,y:0,z:0},spin:{x:0,y:0,z:0}}
   k.calm=change(rest,k.foot,k.normal)
   k.sweep=change(q.incident,k.marker,k.normal)
 }
}
assert.equal(total,close.length)
assert.ok(total)
const data=JSON.stringify({source:sha(readFileSync(fileURLToPath(import.meta.url))),input:sha(enc),patch:sha(readFileSync(p)),prefix:sha(JSON.stringify(events)),count:events.length,seed,tick0,end,maxV:detail.maxV,observed,frames})+'\n'
if(process.argv.includes('--save'))writeFileSync(outName,data,{flag:'wx'})
else assert.equal(data,readFileSync(outName,'utf8'))
console.log(seed,events.length,end/20,observed.length,close.map(e=>[e.time,e.player,e.action,e.speed]))
