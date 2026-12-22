// Run from the game root using Node 24 or newer. No hook or candidate is required.
import {pathToFileURL} from 'node:url'
const {stepBall}=await import(pathToFileURL('src/small-match/rules/contact.ts'))
const {contactDistance:d}=await import(pathToFileURL('src/small-match/model.ts'))
const {DT}=await import(pathToFileURL('src/physics/types.ts'))
const ball={position:{x:0,y:0,z:.005},velocity:{x:-6,y:0,z:0},spin:{x:0,y:0,z:0}}
const players=['A','B'].map((id,i)=>({id,team:i,x:i?d+.030:-d,y:0,vx:i?-4:4,vy:0,
  facing:i?Math.PI:0,number:8,keeper:false}))
const intents=players.map(p=>({facing:p.facing,target:p,action:'hold',swing:0,reason:'probe'}))
const feet=t=>players.map(p=>({x:p.x+p.vx*t,y:0,swing:0,plant:1,phase:0}))
const result=stepBall(ball,players,intents,{start:feet(0),end:feet(DT),spent:new Set()},0)
console.log(JSON.stringify({raw:result.contacts.length,ball:result.ball}))
