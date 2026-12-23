import {readFileSync} from 'node:fs'
import {record,Archive} from './src/eleven/recording.ts'
import {reference} from './src/eleven/match.ts'
import {strip} from './src/eleven-view/presentation.ts'
import {cameraTrack} from './src/eleven-view/camera.ts'
import {matchPlayers,skyAndRed} from './src/body/match.ts'
import {Animator} from './src/body/animation.ts'
import {gaps} from './research/contact/surface.ts'
import {fullPitch} from './src/match-view/ground.ts'
globalThis.fetch=async url=>new Response(readFileSync('public'+url))
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
let config=reference(83167), arch=new Archive()
arch.append(record(config,161).next().value)
let s=strip(arch,config,60), cast=await matchPlayers(skyAndRed)
let view=cameraTrack(s.frames,fullPitch,1280/720,'Wide',1,s.reel.cuts,720)
const actor=Animator.prototype.pose
let snapshot=[]
Animator.prototype.pose=function(p,...args){snapshot.push([p.acceleration,p.brace]);return actor.call(this,p,...args)}
let samples=[0,4,8,12,16,20,24,28,32,36,40,44,48,52,56,60,64,68,72,76,80]
function read(frames){
 cast.prepare(frames,false,s.impacts)
 return samples.flatMap(t=>{
   snapshot=[];cast.update(s.reel.pose(t),view(t),720)
   return snapshot.map(([acc,brace],i)=>({t,id:arch.roster[i].id,acc,brace,action:arch.inspect(t,i).action,deltaV:(s.frames[t+1].players[i].speed-s.frames[t].players[i].speed)*20}))
 })
}
let base=read(s.frames)
let check=read(s.frames.map(f=>({...f,intents:f.players.map((_,i)=>arch.inspect(f.tick,i))})))
let changes=base.map((p,i)=>({...p,withTrace:check[i].brace})).filter(p=>p.withTrace-p.brace>.01)
console.log({samples:base.length,speedChanging:base.filter(p=>Math.abs(p.deltaV)>1).length,nonzero:base.filter(p=>p.acc).length,nonzeroBrace:base.filter(p=>p.brace>0).length,changed:changes.length,example:changes.filter(p=>p.t>=60&&p.action==='press').at(0)??changes.at(-1)})
cast.prepare(s.frames,false,s.impacts)
for (const e of arch.events.filter(e=>['strike','touch'].includes(e.kind)&&e.time>=3&&e.time<=5)){
 const i=arch.roster.findIndex(p=>p.id===e.player),t=e.time*20
 const pose=s.reel.pose(t)
 for(const close of [false,true]){
   cast.update(pose,view(t),720,close)
   const shoes=gaps(cast.group.children[i],pose.ball)
   const mm=v=>Math.round(v*1e4)/10
   console.log(t.toFixed(4),e.kind,e.player,close?'close':'Wide',pose.boots[i].plant, 'gap mm',mm(Math.min(...shoes.map(b=>b.visible))), 'sole mm L/R',shoes.map(b=>mm(b.low)))
 }
}
for (const angle of ['Wide','Tactical']){
 const c=cameraTrack(s.frames,fullPitch,1280/720,angle,1,s.reel.cuts,720)(60)
 const ppm=640*c.projectionMatrix.elements[0]
 console.log(angle, {ppm,ballPx:.22*ppm,spotPx:.24*ppm,maxPlayerDelta:6*.15*ppm})
}
const focal=arch.frame(160).ball
let v=cast.group.position.clone().set(focal.x,focal.z+.11,focal.y).project(view(160))
console.log('open/050',focal,[(v.x+1)*640,(1-v.y)*360])
const pick = r=>r.find(p=>p.id==='home-7'&&p.t===64)
const single=read(s.frames.map(f=>f.tick!==64?f:{...f,intents:f.players.map((_,i)=>arch.inspect(f.tick,i))}))
console.log('Only tick 64 intents changed',arch.traceTick(64),pick(base),pick(single))
const {match}=await import('./src/eleven/match.ts')
const raw=Array.from(match(config,{seconds:16}),v=>v.frame)
const all=s.frames.map((f,i)=>({...f,intents:raw[i].intents}))
samples=[27,64]
for (const frames of [s.frames,all])console.log('F probe',read(frames).filter(x=>(x.t===27&&x.id==='away-9')||(x.t===64&&x.id==='home-7')))
console.log('27 saved',arch.traceTick(27),arch.inspect(27,arch.roster.findIndex(p=>p.id==='away-9')).swing)
const ready=p=>p.swing>0||['press','cover','receive'].includes(p.action)
let missed=0,extra=0,stale=0
for(const f of s.frames) for(let i=0;i<22;i++) {
 const orig=raw[f.tick].intents[i], seen=arch.inspect(f.tick,i)
 if(seen.tick!==f.tick)stale++
 if(ready(orig)&&!ready(seen))missed++
 if(!ready(orig)&&ready(seen))extra++
}
console.log('sparse',{missed,extra,stale,total:s.frames.length*22})
for(const seed of [83167,2201]){
 const cfg=reference(seed)
 const a=new Archive()
 a.append(record(cfg,321).next().value)
 console.log(seed,a.events.map(e=>[e.time.toFixed(5),e.kind,e.player,e.action].join(' ')).join('; '))
}
