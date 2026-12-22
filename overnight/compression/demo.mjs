// A single real game step per call. No private controller or solver entry points.
import {pathToFileURL} from 'node:url'
const {stepBall}=await import(pathToFileURL('src/small-match/rules/contact.ts'))
const {contactDistance:d}=await import(pathToFileURL('src/small-match/model.ts'))
const {DT}=await import(pathToFileURL('src/physics/types.ts'))
const boot=(x,vx,swing=0)=>({x,vx,swing})
function run(name,vy,boots,firstOnly=false) {
  const ball={position:{x:0,y:0,z:0},velocity:{x:0,y:vy,z:0},spin:{x:0,y:0,z:0}}
  const players=boots.map((b,i)=>({id:i?'B':'A',team:i,x:b.x,y:0,vx:b.vx,vy:0,
    facing:i?Math.PI:0,number:8,keeper:false}))
  const intents=players.map((p,i)=>({facing:p.facing,target:p,action:boots[i].swing?'pass':'hold',
    swing:boots[i].swing,reason:'probe'}))
  const feet=t=>boots.map(p=>({x:p.x+p.vx*t,y:0,swing:p.swing,plant:1,phase:0}))
  const result=stepBall(ball,players,intents,{start:feet(0),end:feet(DT),spent:new Set()},0,
    undefined,undefined,1,firstOnly?()=>true:undefined)
  return {name,velocity:result.ball.velocity,spin:result.ball.spin,
    contacts:result.contacts.map(c=>({id:players[c.index].id,kind:c.kind,fraction:c.fraction}))}
}
const squeeze=[boot(-d,10),boot(d,-10)],kick=boot(-d,0,3)
const rebound=time=>[boot(-d-.1*(DT-time),.1,3),boot(d+.001,0)]
console.log(JSON.stringify([
  run('grip at impact',10,squeeze,true),run('grip after turf',10,squeeze),
  run('single',0,[kick]),run('receding',0,[kick,boot(d,6)]),run('loaded',0,[kick,boot(d,0)]),
  run('0.9 ms left',0,rebound(.0009)),run('6 ms left',0,rebound(.006))
],null,2))
