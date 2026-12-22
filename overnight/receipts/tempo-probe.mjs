// No changed controller and no write access to the game.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const {match,reference}=await import(pathToFileURL(process.cwd()+'/src/eleven/match.ts'))
const {seed,seconds,rows,events,arm='base'}=JSON.parse(readFileSync(0,'utf8'))
const fixture=reference(seed)
if(arm==='swap'){
 const [a,b]=fixture.teams
 const p=a.plan
 a.plan=b.plan
 b.plan=p
}else assert.equal(arm,'base')
const minutes=new Map(),collected=[],out=[]
for (const row of rows) {
  const m=events.find(x=>x.player===row.actor && x.time===row.when && (x.kind==='strike'||x.kind==='touch'))
  assert.equal(m?.action,row.receiving_intent)
  assert.ok(Number.isInteger(m.decisionTick))
  row.incoming=m
  row.sight=[]
  out.push(row)
  for(let t=m.decisionTick-12;t<=m.decisionTick+6;t++){
    if(!minutes.has(t))minutes.set(t,[])
    minutes.get(t).push(row)
  }
}
function observe(b,i){
  const list=minutes.get(b.tick)
  if(!list)return
  for(const r of list)if(b.self.id===r.actor){
    const s=b.self,m=b.ball, a=m?Math.atan2(m.y-s.y,m.x-s.x):0
    const d=m?Math.hypot(m.x-s.x,m.y-s.y):null
    const v=m?Math.hypot(m.vx,m.vy):null
    const radial=m?-(m.vx*Math.cos(a)+m.vy*Math.sin(a)):null
    const gate=m&&v>1.5&&radial>.5*v
    r.sight.push([b.tick,v,radial,d,m?.age??null,!!gate,i.action,i.swing,!!b.justTouched,!!b.recovering,
       i.chosenAt??null,Math.hypot(s.vx,s.vy),s.facing,i.facing])
    if(b.tick===r.incoming.decisionTick) {
      assert.equal(i.action,r.incoming.action)
      r.why=i.reason
    }
  }
}
for (const s of match(fixture,{seconds,observe}))collected.push(...s.events)
assert.equal(events.length,collected.length)
assert.equal(JSON.stringify(collected),JSON.stringify(events))
for(const r of out)assert.equal(r.sight.length,19)
console.log(JSON.stringify({seed,seconds,events:collected.length,digest:createHash('sha256').update(JSON.stringify(collected)).digest('hex'),
  fields:['tick','believedSpeed','toward','distance','age','incomingGate','action','request','felt','recovering','chosenAt','rootSpeed','facing','requestedFacing'],rows:out}))
