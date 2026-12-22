import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const root=process.cwd()+'/'+process.env.M
const {configure,capture,arrivals,digest,distance,steps}=await import(root+'/core.mjs')
const {readMatch,selected}=await import(root+'/observe.mjs')
const receipt=job=>JSON.parse(readFileSync(process.env.R+'/one-setting-'+job+'.json')).data
for(const [job,seed,team,key] of [['p01',83167,0,'direct'],['p01',83167,0,'press'],['batch2',9898009,1,'direct']]){
 const r=receipt(job).find(x=>x.seed===seed); assert(r)
 const p=r.panel.find(v=>v.team===team&&v.key===key), t=p.firstRequest.tick,id=p.firstRequest.actors[0].id
 for(const [j,change] of [null,p].entries()){
   const fixture=configure(seed,change)
   const run=await readMatch(fixture,[id])
   assert.equal(run.stream,j?p.stream:r.reference)
   const plain=capture(fixture)
   assert.equal(plain.stream,run.stream)
   const d=run.frames[t],idx=d.players.findIndex(x=>x.id===id)
   const b=run.privateRows.get(id)[t], a=d.intents[idx]
   const row=run.actors.get(id)
   const near=d.players.filter(x=>x.team!==team).sort((u,v)=>distance(u,b.self)-distance(v,b.self))[0]
   const gap=distance(near,b.self)
   const actual=arrivals(run,t)
   assert.deepEqual(actual[0],p.firstRequest.next[j])
   const choice=selected(run,id,a)
   console.log(seed,id,t,change?.to??p.from,'plain=inspected=receipt',run.stream,'live steps',run.live.filter(Boolean).length,'near',near.id,gap,'tracks',b.others.length,'fresh',b.others.filter(x=>x.age===0).length)
   console.log(JSON.stringify({intent:a,chosen:choice,close:row.closing[t],receiver:b.others.find(x=>x.id===choice?.receiver),changes:run.changes}))
   console.log('options',row.options[t]?.filter(x=>x.receiver).map(x=>[x.receiver,x.benefit.toFixed(6),x.arrival.x.toFixed(3)].join(' ')).join(' | '))
   if (key==='press')assert.deepEqual(row.closing[t].target,a.target)
   const gaps=[]
   for (let i=(t-20)*steps;i<=(t+60)*steps;i++){
     const sample=run.live[i]
     if(!sample){gaps.push(i);continue}
     if(!(i%steps))assert.deepEqual(sample.ball,run.frames[i/steps].ball)
   }
   console.log('gaps',gaps.length)
   for (const e of run.events.filter(e=>e.time>=t/20-1&&e.time<t/20+4.75))console.log(e.time.toFixed(8),e.player,e.kind,e.action||'-',e.decisionTick||'-',e.position.x.toFixed(2),e.position.y.toFixed(2))
   let last=''
   for(let i=t-13;i<t+65;i++){
     const f=run.frames[i],u=f.intents[idx], s=[u.action,u.swing,u.chosenAt,selected(run,id,u)?.kind,selected(run,id,u)?.receiver].join(' ')
     if(s!==last)console.log(i,s)
     last=s
   }
 }
}
