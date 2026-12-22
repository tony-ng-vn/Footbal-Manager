import {readFileSync} from 'node:fs'
import {isDeepStrictEqual as equal} from 'node:util'
import assert from 'node:assert/strict'
const {P,K}=process.env
const {reference,record}=await import(K+'/game.ts')
const {gap}=await import(P+'/motion.ts')
const {runner,cue,data}=JSON.parse(readFileSync(new URL('body.json',import.meta.url)))
const free=record(reference(2201),504,{id:runner,tick:cue,arm:'stand'})
const stock=record(reference(2201),504)
const i=free.frames[cue].players.findIndex(p=>p.id===runner)
const result=data.map(row=>{
 const {tick}=row, a=free.frames[tick], b=stock.frames[tick]
 const p=a.players[i],e=row.stopped
 assert(equal(a.ball,b.ball))
 const nearest=(f,q)=>f.players.filter(x=>x.id!==runner).map(x=>({id:x.id,gap:gap(x,q),x:x.x,y:x.y})).sort((x,y)=>x.gap-y.gap)[0]
 return {tick,delta:gap(p,e),standSpeed:p.speed,freeGap:gap(p,a.ball),fixedWorldGap:e.gap,
  freeNearest:nearest(a,p),fixedWorldNearest:nearest(b,e),free:[p.x,p.y],fixed:[e.x,e.y]}
})
console.log(JSON.stringify({first:result.find(r=>r.delta>1e-9),at498:result.find(r=>r.tick===498),result},null,2))
