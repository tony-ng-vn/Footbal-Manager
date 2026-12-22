import {pathToFileURL} from 'node:url'
const {bend,examine}=await import(pathToFileURL(process.cwd() + '/' + process.env.L + '/bend.mjs'))
for(const turn of [false,true]){
 const g=bend({turn})
 const q=examine(g)
 console.log(turn, JSON.stringify(q.hits),JSON.stringify(q.impacts))
 for(const a of q.trace){
   const b=a.privateBall
   console.log([a.tick, a.action,a.privateRivalAge,b?.age,b?.x,b?.y,b?.vx,b?.vy,a.position[0],a.position[1],a.target[0],a.target[1]].map(v=>Number.isFinite(v)?v.toFixed(3):String(v)).join(' '))
 }
}
