import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {from,save,lines} from './lib.mjs'
import {play,lanes} from './compare.mjs'
import {archive} from './replay.mjs'
const {references}=await from('encounter/references')
const {motion}=await from('feet/feet')
const source=archive()
const {records}=JSON.parse(gunzipSync(readFileSync(process.argv[2])))
const inputs=['controls','validation','final','broad'].flatMap(g=>lines('timing/frozen/'+g))
function clip(row){
 if(row.name)return row
 const start=inputs.find(p=>p.key===row.key&&p.side===row.side&&p.group===row.group).input
 const actors=lanes('solo',{start})[row.arm]
 const {r}=play(start,actors,true)
 const person=r.people[row.player]
 const anchors=[],index=new Map()
 const anchor=p=>{
   if(!p)return null
   if(!index.has(p))index.set(p,anchors.push(p)-1)
   return index.get(p)
 }
 const frames=row.frames.map((f,k)=>{
   const p=person.poses[k]
   const boots=p.boots.map((b,j)=>{
     for(const name of ['toe','heel'])assert.deepEqual(JSON.parse(JSON.stringify(b[name])),f.boots[j][name])
     return {...b,plant:anchor(b.plant)}
   })
   return {k,poses:[{...p,boots}],ball:f.ball}
 })
 return {frames,players:[{...person,anchors}],hz:120,duration:2,radius:.11,idle:motion.Right.tracks.Idle.duration}
}
const rows=[]
for(const [i,r] of records.entries()){
 const row=source[i],poses=clip(row)
 for(const [j,h] of r.hits.entries()){
  // The old reader accepts one event per interval. Give it just the
  // requested exact state and check all three coordinates against source.
  const sample=references({...poses,hits:[h],rejected:[],invalid:null,credibleUntil:2},[h.time])[0]
  const p=h.incident.position
  assert.deepEqual(sample.centre,[p.x,p.z+.11,p.y])
  const active=sample.players.find(b=>b.id===h.player).boots.find(b=>b.side===h.side)
  assert.ok(Math.abs(active[h.part].gapMm)<1e-8)
  rows.push({id:r.id,index:j,k:h.k,t:h.time,player:h.player,side:h.side,part:h.part,skin:active.skinMm,
   low:active.lowMm,gap:active[h.part].gapMm,diff:active[h.part].differenceMm,boots:sample.players.flatMap(x=>x.boots.map(b=>[x.id,b.side,b.skinMm]))})
 }
}
for(const part of [rows.filter(x=>!x.id.startsWith('9868816')),rows.filter(x=>x.id.startsWith('9868816'))]){
 const v=part.map(r=>r.skin)
 console.log('n',v.length,'min',Math.min(...v),'max',Math.max(...v),'positive',v.filter(x=>x>0).length,'below',v.filter(x=>x<0).length,'chord-to-rendered-mm',Math.max(...part.map(x=>x.diff)))
 for(const x of part.filter(x=>x.id==='9868816-Right-active'||x.id==='near/fixed/Right'||x.id==='9867859/chosen/Right'||x.id==='9867857/chosen/Right'&&!x.index))
   console.log(x.id,x.t,x.player,x.side,'skin mm',x.skin,'low',x.low,'marker',x.diff)
}
save(process.argv[3],rows)
