// Diagnostic only. The wrapper installs a disposable copy of the sealed source.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync, existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {realpathSync} from 'node:fs'
const cwd=realpathSync(process.cwd()),temp=realpathSync(tmpdir())
assert(cwd.startsWith(resolve(temp,'joint-batch-')) && !existsSync('.git'))
const [ss,st,key,sframe,smotor,who,hashA,hashB]=process.argv.slice(2)
const seed=+ss,team=+st,frame=+sframe, motor=+smotor
assert(['press','direct'].includes(key) && [0,1].includes(team) && frame<=motor && motor<=400)
function insert(path,before,line){
 const t=readFileSync(path,'utf8')
 assert.equal(t.split(before).length,2)
 writeFileSync(path,t.replace(before,before+'\n'+line))
}
insert('src/eleven/match.ts','      before(state) {','        globalThis.recordDecision(state.tick, coaches)')
insert('src/small-match/player.ts','    const utility = benefit - cost - 5 * risk','    globalThis.scoreChoice(belief,self,kick,receiver,utility,benefit,cost,risk)')
const {match,reference}=await import('./src/eleven/match.ts')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const fixture=reference(seed)
const raw=fixture.teams[team].plan[key],alt=fixture.teams[1-team].plan[key]
assert.notEqual(raw,alt)
const time=frame/20
function run(label,pred){
 const f=reference(seed),isBase=label==='base',isFull=label==='all'
 if(isFull)f.teams[team].plan[key]=alt
 const records=[],priv=[],scores=[],frames=[],events=[],h=createHash('sha256'),allChoices=[]
 let ticks=0
 globalThis.recordDecision=(t,coaches)=>{
   assert.equal(t,ticks++)
   const c=coaches[team].plan
   if(!isBase&&!isFull)c[key]=pred(t)?alt:raw
   assert.equal(c[key],pred(t)?alt:raw)
 }
 globalThis.scoreChoice=(b,self,kick,receiver,total,benefit,cost,risk)=>{
  if(self.id!==who||b.tick<Math.max(0,frame-25)||b.tick>motor+2)return
  assert(Number.isFinite(total))
  scores.push({tick:b.tick,action:kick.action,id:receiver?.id??null,total,benefit,cost,risk,aim:{...kick.aim}})
 }
 function observe(b,i){
  if(b.tick<frame-25||b.tick>motor+2)return
  if(b.self.id===who){
   priv.push({tick:b.tick,belief:digest(b),intent:structuredClone(i)})
   if(b.tick===frame)allChoices.push({self:{...b.self},ball:b.ball&&{...b.ball},
     rivals:b.others.filter(a=>a.team!==team).map(o=>[o.id,o.age,Math.hypot(o.x-b.self.x,o.y-b.self.y)]).sort((a,b)=>a[2]-b[2]).slice(0,3)})
  }
 }
 for(const item of match(f,{seconds:24,observe})){
  h.update(JSON.stringify(item)); const a=item.frame
  assert.equal(a.tick,frames.length)
  frames.push(a);records.push(digest(item));events.push(...item.events)
 }
 assert.equal(ticks,481);assert.equal(allChoices.length,1)
 const contacts=events.filter(e=>['strike','touch'].includes(e.kind)&&e.decisionTick>=frame&&e.time>=time-1e-9&&e.time<=time+4)
 const row={label,hash:h.digest('hex'),contacts:contacts.slice(0,4),n:contacts.length,prefix:digest(records.slice(0,frame)),
  view:allChoices[0],observations:priv.filter(x=>[frame,motor].includes(x.tick)),scores:scores.filter(x=>[frame,motor].includes(x.tick)).sort((a,b)=>a.tick-b.tick||b.total-a.total)}
 return {frames,records,events,row,priv,scores}
}
const A=run('base',()=>false),B=run('all',()=>true)
assert.equal(A.row.hash,hashA);assert.equal(B.row.hash,hashB)
const selected=x=>x.frames[frame].players.findIndex(a=>a.id===who)
const k=selected(A);assert(k>=0&&k===selected(B))
const motorCmd=q=>[q.target,q.facing,q.swing]
function first(a,b,get){let j=a.frames.findIndex((f,i)=>!same(get(f),get(b.frames[i])));return j<0?null:j}
const full=f=>f,request=f=>f.intents.map(motorCmd),justBody=f=>f.players,justBall=f=>f.ball
assert.equal(first(A,B,full),frame)
assert.equal(first(A,B,request),motor)
assert(!same(A.frames[motor].intents[k],B.frames[motor].intents[k]))
assert.equal(A.row.observations[0].belief,B.row.observations[0].belief)
assert.equal(A.row.prefix,B.row.prefix)
const series=[A,B,run('sham',()=>false),run('throughHook',()=>true),run('firstOnly',t=>t===frame),run('skipFirst',t=>t!==frame),
 run('delayed',t=>t===motor+1),run('fromMotion',t=>t>=motor)]
if(frame!==motor)series.push(run('motionOnly',t=>t===motor),run('fromFirst',t=>t>=frame))
assert.equal(A.row.hash,series[2].row.hash);assert.equal(B.row.hash,series[3].row.hash)
function result(x){
 const r=x.row
 assert.equal(A.row.observations[0].belief,r.observations[0].belief)
 assert.equal(r.prefix,A.row.prefix)
 const d={}
 for(const [n,o] of [['base',A],['all',B]]){
  const common=f=>first(o,x,f)
  d[n]={frame:common(full),motor:common(request),body:common(justBody),ball:common(justBall),sameStream:o.row.hash===r.hash,
    firstSame:same(o.row.contacts[0],r.contacts[0]),pairSame:same(o.row.contacts.slice(0,2),r.contacts.slice(0,2))}
 }
 const sight=idx=>x.frames[idx].intents[k]
 const retained=({action,aim,chosenAt,swing,reason})=>({action,aim,chosenAt,swing,reason})
 return {...r,d,atFirst:retained(sight(frame)),atMotion:retained(sight(motor)),firstChoice:x.scores.find(v=>v.tick>=frame)?.tick??null}
}
const data=series.map(result)
writeFileSync('trial.json',JSON.stringify({seed,team,key,frame,motor,who,raw,alt,data}),{flag:'wx'})
for(const {label,d,contacts,atFirst} of data)console.log(label,d.base.motor,d.all.motor,contacts[0]?.player,contacts[0]?.time,atFirst.chosenAt)
