import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {P,K}=process.env
const {reference,record,read,contrast,digest}=await import(K+'/game.ts')
const {controls,checkpoints,downstream}=await import(K+'/motor.ts')
const {gap}=await import(P+'/motion.ts')
const {cue,normal}=JSON.parse(readFileSync(new URL('baseline.json',import.meta.url)))
const {runner,winner,loss}=normal.entry
const tape=record(reference(2201),540), {frames,events}=tape
const j=frames[cue].players.findIndex(p=>p.id===runner), prior=frames[cue-1].intents[j]
const actual=read(tape,j,540), {masked,isolated}=contrast(tape,j,actual,cue,'ball',cue+2)
assert(isolated)
assert.equal(digest(actual.beliefs[cue]),normal.firstView)
const stop=events.find(e=>e.time>loss&&(e.kind==='strike'||(e.kind==='touch'&&e.player!==winner)||!['touch','control'].includes(e.kind)))
const end=Math.min(Math.ceil(stop?.time*20-1e-8)-1||540,Math.floor((loss+3)*20))
const legs=checkpoints(tape,new Set([cue])).get(cue)
const paths=downstream(tape,j,cue,end,legs,{...controls(prior,masked.intents,cue+2),
  label:()=>({...prior,action:'press'}),replay:(_t,_p,current)=>current})
const at=frames[cue].players[j]
const data=paths.map(({tick,actual,arms})=>{
 assert.deepEqual(actual,arms.replay)
 assert.deepEqual(arms.held,arms.label)
 const ball=frames[tick].ball
 const pair=p=>({x:p.x,y:p.y,gap:gap(p,ball),separation:gap(p,actual),gain:gap(p,ball)-gap(actual,ball),
  travel:Math.hypot(p.vx,p.vy)<1e-9?null:Math.atan2(p.vy,p.vx),facing:p.facing})
 return {tick,actual:pair(actual),fixed:pair(at),held:pair(arms.held),stopped:pair(arms.stopped),omitted:pair(arms.omitted)}
})
const test=data[10]
const entries=Object.fromEntries(['actual','held','fixed','stopped','omitted'].map(k=>[k,data.find(p=>p[k].gap<=5)?.tick??null]))
console.log(JSON.stringify({runner,cue,legs:legs.get(runner),stop,end,entries,
 response:test&&['held','stopped','fixed'].every(k=>test[k].gain>=.1),
 benefit:test?.omitted.gain>=.02,halfSecond:test,data},null,2))
