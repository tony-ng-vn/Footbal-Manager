// Post-freeze diagnostic of the one changed ordering. Reads the frozen arm.
// The only hooks expose two functions for checks without changing their code.
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const source=name=>new URL(name+'.mjs',root).href
const {record,hash}=await import(source('observe'))
const {select}=await import(source('selection'))
const {evaluate}=await import(source('probe'))
const {snap}=await import(source('gait'))
const {sweep,earliest,norm,point,centre}=await import(source('sweep'))
const extra={[source('response')]:'response',[source('independent')]:'check'}
const hook=registerHooks({load(url,ctx,next) {
 const result=next(url,ctx)
 if (!extra[url]) return result
 return {...result,source:result.source.toString()+'\nexport { '+extra[url]+' }\n'}
}})
const {response}=await import(source('response'))
const {check}=await import(source('independent'))
hook.deregister()
const cases=JSON.parse(readFileSync(process.env.O+'/results/heldout.json')).cases
const changed=cases.flatMap(r=>r.passes).filter(p=>p.reaction?.outcome==='early')
assert.equal(changed.length,1)
const row=changed[0], hit=row.reaction.first, test=row.opportunities[0]
const t=await record(row.seed,row.variant,34)
assert.equal(hash(t.audit),hash(cases.find(c=>c.audit.seed===row.seed && c.audit.variant===row.variant).audit))
const q=select(t).find(p=>p.release===row.release).q
const i=q.b.index
const flip=v=>({...v,y:-v.y})
const ball=b=>({position:flip(b.position),velocity:flip(b.velocity),spin:{x:-b.spin.x,y:b.spin.y,z:-b.spin.z}})
const footwear=boots=>boots.map(p=>p.map(b=>({toe:flip(b.toe),heel:flip(b.heel)})).reverse())
const state={tests:0,minimum:Infinity,actor:Infinity,candidates:[]}, anchors=[], motion=[]
let prev, reflected, arc, diagnostic
const [verified]=evaluate(t,[q],{response},(k,players)=>{
 if (k>hit.k+1) return
 const now=players.map(p=>p.boots)
 if (k===test.k || [60,66,72].includes(k-test.k) || k===hit.k || k===hit.k+1) {
  const p=players[i]
  anchors.push({k,plants:p.boots.map(b=>!!b.plant),clearance:p.boots.map(b=>b.clearance),kickWeight:p.weights.Kick})
  motion.push({k,pose:snap(p),view:t.eyes[Math.floor(k/6)][i],command:t.frames[Math.floor(k/6)].intents[i]})
 }
 const s=q.chords.find(c=>c.k===k-1)
 if (s) {
  assert.equal(state.candidates.length,0)
  assert(!reflected)
  check(s,q,prev,now,t.ids,state)
  const a=footwear(prev), b=footwear(now), mirror={...s,start:ball(s.start),end:ball(s.end)}
  reflected=earliest(t.ids.flatMap((id,j)=>sweep(mirror,a[j],b[j],id)))
  if (s.k===hit.k) {
   arc=s
   const gaps=now.flatMap((pair,j)=>pair.flatMap((v,l)=>['toe','heel'].map(part=>({
    player:t.ids[j],side:l?'Right':'Left',part,gap:norm(centre(hit.incident),point(prev[j][l][part],v[part],hit.fraction))-.165
   })))).sort((a,b)=>a.gap-b.gap)
   diagnostic={winner:gaps[0],other:gaps[1],otherPlayer:gaps.find(g=>g.player!==hit.player),
     otherFoot:gaps.find(g=>g.player===hit.player&&g.side!==hit.side),sameChordCandidates:state.candidates}
  }
 }
 prev=now
})
assert.equal(hash(verified),hash(row.reaction))
const first=state.candidates[0]
assert.equal(first.player,hit.player)
assert.equal(first.side,hit.side)
assert.equal(first.part,hit.part)
assert(!first.occupied && Math.abs(first.time-hit.time)<1e-10)
assert.equal(reflected.player,hit.player)
assert.equal(reflected.side,hit.side==='Left'?'Right':'Left')
assert.equal(reflected.part,hit.part)
assert(Math.abs(reflected.time-hit.time)<1e-10)
const id=m=>m?'alias-'+((t.ids.indexOf(m)*7+3)%22):m
const x=h=>({...h,index:21-h.index,event:{...h.event,player:id(h.event.player)}})
const flipped={seed:t.seed,variant:t.variant,ids:t.ids.map(id).reverse(),
 roots:t.roots.map(p=>p.toReversed()),eyes:t.eyes.map(v=>v.map(b=>({...b,id:id(b.id)})).reverse()),
 frames:t.frames.map(f=>({intents:f.intents.toReversed()}))}
const renaming={...q,a:x(q.a),b:x(q.b),name:id(q.name)}
const [renamed]=evaluate(flipped,[renaming],{response})
assert.equal(renamed.first.player,id(hit.player))
assert.equal(renamed.first.time,hit.time)
assert.equal(renamed.first.side,hit.side)
const withheld={...t,frames:t.frames.map((f,k)=>({intents:f.intents.map((cmd,j)=>
 j===i && k/20>=row.release && k/20<=row.stockTime && cmd.action==='receive'?{...cmd,action:undefined}:cmd)}))}
const [ablation]=evaluate(withheld,[q],{response})
assert.equal(ablation.outcome,'miss')
assert.equal(ablation.atStock.gap,row.atStock.gap)
const output={setup:t.audit,stock:row,launch:test,first,reflected,renamed:renamed.first,ablation,
 intervals:state.tests,anchors,motion,arc,diagnostic}
const target=process.argv[2]??process.env.O+'/early.json'
writeFileSync(target,JSON.stringify(output,null,2)+'\n',{flag:'wx'})
console.log('bisection / reflected / renamed / no private trigger',first,reflected.side,reflected.time,renamed.first.time,ablation.outcome,ablation.atStock.gap)
console.log(JSON.stringify(diagnostic))
console.log(anchors.map(a=>[a.k,a.plants,a.kickWeight]))
console.log(motion[0].command,motion[0].view,'at entry',motion.at(-2).command)
