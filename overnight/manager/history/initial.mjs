import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const {configure,capture,arrivals,digest,distance}=await import(process.cwd()+'/'+process.env.M+'/core.mjs')
const [r]=JSON.parse(readFileSync(process.env.R+'/one-setting-p01.json')).data
const p=r.panel.find(v=>v.team===0&&v.key==='direct')
const x=p.firstRequest.actors[0],t=p.firstRequest.tick
for(const [j,change] of [null,p].entries()){
 const q=capture(configure(r.seed,change),[x.id])
 assert.equal(q.stream,j?p.stream:r.reference)
 assert.equal(q.input,j?p.initial:r.base)
 const b=q.privateRows.get(x.id)[t]
 assert.equal(digest(b),x.obs.input)
 const contacts=arrivals(q,t)
 assert.deepEqual(contacts[0],p.firstRequest.next[j])
 const k=q.frames[t].players.findIndex(v=>v.id===x.id)
 const near=q.frames[t].players.filter(v=>v.team!==b.self.team).sort((u,v)=>distance(u,b.self)-distance(v,b.self))[0]
 console.log(JSON.stringify({stream:q.stream,total:q.frames.length,events:q.events.length,changes:q.changes,near:[near.id,distance(near,b.self)],belief:digest(b),aim:q.frames[t].intents[k],snapshots:b.others.filter(v=>v.team===0).map(v=>[v.id,+v.x.toFixed(3),+v.y.toFixed(3),v.age])}))
 console.table(q.events.filter(e=>e.time>=t/20-.75&&e.time<t/20+5).map(e=>[e.time,e.kind,e.player,e.action,e.decisionTick,e.speed]))
 let last=''
 for(let i=t-8;i<t+49;i++){
   const f=q.frames[i],a=f.intents[k], s=[a.action,a.swing,a.reason,a.chosenAt].join(' ')
   if(s!==last)console.log(i,s)
   last=s
 }
}
