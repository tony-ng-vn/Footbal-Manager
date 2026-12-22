// Retrospective observations of ordinary play. All input clocks and events are external labels.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const {match,reference}=await import(pathToFileURL(process.cwd()+'/src/eleven/match.ts'))
const {seed,seconds,events,reads,arm='base'}=JSON.parse(readFileSync(0,'utf8'))
const want=new Map(), look=new Map(), stream=[]
const xy=p=>[p.x,p.y]
const at=(t,i)=>t+' '+i
const short=p=>p?[p.x,p.y,p.age,p.vx,p.vy]:null
for(const r of reads){
  assert.ok(r.k<=r.e)
  r.route=[]
  for(let n=r.k-8;n<=r.e;n++){
    let key=at(n,r.actor)
    if(!want.has(key))want.set(key,[])
    want.get(key).push(r)
  }
}
function observe(b,i){
  const key=at(b.tick,b.self.id)
  if(want.has(key)){
    for(const r of want.get(key)){
      const p=b.self,t=i.target
      r.route.push([b.tick,i.action,p.x,p.y,p.vx,p.vy,p.facing,t.x,t.y,i.facing,b.ball?.age??null,
           b.ball?.x??null,b.ball?.y??null])
    }
  }
  if(i.aim&&i.chosenAt===b.tick){
    look.set(key,{aim:xy(i.aim),mates:Object.fromEntries(b.others.filter(q=>q.team===b.self.team).map(q=>[q.id,short(q)]))})
  }
}
const fixture=reference(seed)
const [a,b]=fixture.teams
if(arm==='flip')fixture.homeDirection=-1
else if(arm==='swap')[a.plan,b.plan]=[b.plan,a.plan]
else assert.equal(arm,'base')
for (const s of match(fixture,{seconds,observe})){
  stream.push(...s.events)
  const f=s.frame
  for(const r of reads) {
    if(f.tick===r.k-8)r.dead=!!f.restart
    if(f.tick===r.k){
      const idx=f.players.findIndex(p=>p.id===r.passer)
      const i=f.intents[idx]
      assert.equal(i.action,'pass')
      const q=f.players.find(p=>p.id===r.actor)
      const choice=look.get(at(i.chosenAt,r.passer))
      assert.ok(i.aim)
      if(choice)assert.deepEqual(choice.aim,xy(i.aim))
      const named=/Lead (\S+) by/.exec(i.reason)?.[1]??null
      r.launch={ball:xy(f.ball),receiver:xy(q),aim:xy(i.aim),chosen:i.chosenAt,named,reason:i.reason,
        seen:choice?.mates[r.actor]??null,target:choice?.mates[named]??null,requestCaptured:!!choice}
    }
    if(f.tick===r.e){r.ballEnd=xy(f.ball);r.receiverEnd=xy(f.players.find(p=>p.id===r.actor))}
  }
}
assert.equal(events.length,stream.length)
assert.ok(JSON.stringify(events)===JSON.stringify(stream),'Different event prefix')
for(const r of reads) {
  assert.equal(r.route.length,r.e-r.k+9)
  for(const [j,q] of r.route.entries())assert.equal(q[0],r.k-8+j)
  assert.deepEqual(r.route[8].slice(2,4),r.launch.receiver)
  assert.deepEqual(r.route.at(-1).slice(2,4),r.receiverEnd)
}
console.log(JSON.stringify({digest:createHash('sha256').update(JSON.stringify(stream)).digest('hex'),
 fields:['tick','action','x','y','vx','vy','facing','targetX','targetY','targetFacing','ballAge','ballX','ballY'],reads}))
