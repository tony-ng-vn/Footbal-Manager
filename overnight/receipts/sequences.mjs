// External illustration selector. No controller or match changes. Run from a source export.
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
const {match,reference} = await import(pathToFileURL(resolve('src/eleven/match.ts')).href)
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const precise=v=>Math.round(v*1000)/1000
const output=[]
for (const seed of [83167,2201,2202,2203,2204,2205]) {
 const samples=[...match(reference(seed),{seconds:34})]
 const events=samples.flatMap(s=>s.events).filter(e=>e.kind!=='control')
 const rows=[]
 for(const [i,pass] of events.entries()){
   if(pass.kind!=='strike'||pass.action!=='pass'||pass.time>30)continue
   const e=events[i+1], rec={from:pass.player,pass:precise(pass.time)}
   rows.push(rec)
   if(!e){rec.label='censored';continue}
   Object.assign(rec,{contact:precise(e.time),by:e.player,event:e.kind,request:e.action})
   if(e.kind!=='touch'&&e.kind!=='strike'){rec.label='interrupted';continue}
   if(e.time>30){rec.label='after-window';continue}
   if(pass.player===e.player){rec.label='same-footballer';continue}
   if(pass.team!==e.team){rec.label='opponent';continue}
   const tick=Math.ceil(e.time*20),{frame:f}=samples[tick],{frame:old}=samples[tick-10]
   const p=f.players.find(x=>x.id===e.player)
   if(!p||f.restart||old.restart){rec.label='interrupted';continue}
   const opp=f.players.filter(q=>q.team!==p.team).sort((a,b)=>gap(a,p)-gap(b,p))[0]
   const prior=who=>old.players.find(x=>x.id===who.id)
   const d=gap(p,opp),before=gap(prior(p),prior(opp))
   const dirSpeed=((p.x-opp.x)*opp.vx+(p.y-opp.y)*opp.vy)/(d||1)
   const next=e.kind==='strike'?e:events.slice(i+2).find(x=>x.kind!=='touch'||x.player!==e.player)
   const further=next&&next.time-e.time<=3
   const outcome=!further?'no-decisive-event':next.kind==='strike'&&next.player===e.player?'self-'+next.action:
    ['touch','strike'].includes(next.kind)?next.team===e.team?'teammate-contact':'opponent-contact':next.kind
   Object.assign(rec,{label:d<=2&&before-d>=.25?'closing':d>4?'open':'middle',tick,opp:opp.id,d:precise(d),
     closed:precise(before-d),oppApproach:precise(dirSpeed),outcome,next:further?next.player:undefined,
     delay:further?precise(next.time-e.time):undefined})
 }
 const prefix=samples.filter(q=>q.frame.tick<=300).flatMap(q=>q.events)
 output.push({seed,shortHash:createHash('sha256').update(JSON.stringify(prefix)).digest('hex'),rows})
}
console.log(JSON.stringify(output,null,2))
