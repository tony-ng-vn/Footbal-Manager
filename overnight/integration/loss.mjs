import {pathToFileURL} from 'node:url'
const load=file=>import(pathToFileURL(process.cwd()+'/'+file).href)
const {reference}=await load('src/eleven/match.ts')
const {opening}=await load('research/phase1/integration/recording.ts')
const {impulse,distance}=await load('research/phase1/integration/passage.ts')
const results=[]
for(const input of process.argv.slice(2)){
 const seed=Number(input)
 const a=opening(reference(seed))
 let last
 for(const e of a.events){
   if(e.kind==='control')continue
   if(last&&impulse(e)&&e.team!==last.team){
     const frame=a.frames[e.decisionTick]
     const players=frame.players.filter(p=>p.team===last.team&&p.id!==last.player)
     const contenders=players.map(p=>{
       const i=frame.players.indexOf(p)
       const seen=[]
       for(let t=last.decisionTick+1;t<=e.decisionTick;t++) if(a.requests[t][i].action==='receive')seen.push(t)
       return {p:p.id,gap:distance(p,e.position),start:seen[0],last:seen.at(-1),action:a.requests[e.decisionTick][i].action}
     }).filter(q=>q.start).sort((a,b)=>a.gap-b.gap)
     results.push({seed,pass:last.time,from:last.player,at:e.time,by:e.player,tick:e.decisionTick,contenders})
   }
   last=e.kind==='strike'&&e.action==='pass'?e:undefined
 }
}
console.log(JSON.stringify(results,null,2))
