// Renderer-independent comparison. Use the official match module with no observer.
import {match,reference} from './src/eleven/match.ts'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
const sha=x=>createHash('sha256').update(x).digest('hex')
const hash=x=>sha(JSON.stringify(x))
const [label]=process.argv.slice(2)
assert.ok(['original','joint'].includes(label))
const root=process.env.PHASE_RECEIPT
assert.ok(root)
const bytes=readFileSync(join(root,'../candidate/episodes.json'))
assert.equal(sha(bytes),'2d17de2b5ed3da59a79eedde71561e3707b2ab5ade85de50dfc18efbbe8d0688')
const {cases}=JSON.parse(bytes)
const inputs=[[2201,20,'reference'],[83167,50,'reference'],[2202,20,'reverse'],[9869000,20,'swap plans']]
assert.equal(cases.length,inputs.length)
let proof=[]
for(let i=0;i<inputs.length;i++){
 const [seed,seconds,variation]=inputs[i]
 const fixture=reference(seed),entry=cases[i],sample=entry[label]
 if(variation==='reverse')fixture.homeDirection=-1
 const [home,away]=fixture.teams
 if(variation==='swap plans')[home.plan,away.plan]=[away.plan,home.plan]
 assert.deepEqual(entry.input.fixture,fixture)
 assert.deepEqual([entry.input.seed,entry.input.seconds,entry.input.variation],inputs[i])
 const events=[],changes=[],paths=[]
 const frames=createHash('sha256'),stream=createHash('sha256')
 let n=0
 for(const item of match(fixture,{seconds})){
  const f=item.frame
  assert.equal(f.tick,n++)
  frames.update(JSON.stringify([item.period,item.halfEnd,f,item.frameHits])+'\n')
  stream.update(JSON.stringify(item)+'\n')
  if(!f.restart && f.tick%20===0)paths.push([f.tick/20,f.ball.x,f.ball.y,...f.players.flatMap(p=>[p.x,p.y])])
  events.push(...item.events);changes.push(...item.changes)
 }
 assert.equal(n,seconds*20+1);assert.equal(sample.samples,n)
 const values={frameHash:frames.digest('hex'),streamHash:stream.digest('hex'),eventHash:hash(events),coachHash:hash(changes),pathHash:hash(paths)}
 for(const [k,v] of Object.entries(values))assert.equal(v,sample[k],seed+' '+k)
 assert.equal(values.streamHash,sample.unobservedStreamHash)
 assert.equal(JSON.stringify(events),JSON.stringify(sample.events))
 assert.equal(JSON.stringify(changes),JSON.stringify(sample.changes))
 let long=false
 if(label==='joint' && variation!=='swap plans'){
  const q=join(root,'full',variation==='reverse'?'joint-flip':'joint',String(seed))
  const rec=f=>JSON.parse(gunzipSync(readFileSync(join(q,f+'.json.gz'))))
  assert.deepEqual(JSON.parse(JSON.stringify(events)),rec('events').filter(e=>e.time<seconds))
  assert.deepEqual(JSON.parse(JSON.stringify(paths)),rec('paths').filter(x=>x[0]<=seconds))
  long=true
 }
 proof.push({seed,seconds,variation,n,events:events.length,paths:paths.length,...values,long})
}
writeFileSync('prefix.json',JSON.stringify({label,input:sha(bytes),proof}),{flag:'wx'})
for(const q of proof)console.log(q.seed,q.variation,q.n,q.events,q.paths,q.long)
