import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href)
const {reference}=await load('src/eleven/match.ts')
const {opening}=await load('research/phase1/integration/recording.ts')
const {capture,compare}=await load('research/phase1/integration/compare.ts')
const {passages}=await load('research/phase1/integration/passage.ts')
const rows=[]
for(const seed of [83167,2201]){
  const config=reference(seed),a=opening(config),again=opening(config)
  const {player,contact,pass}=passages(a)[0]
  const id=player,t=contact.decisionTick
  const before=capture(a,id,t)
  const file=JSON.stringify(before)
  assert.deepEqual(JSON.parse(file),JSON.parse(JSON.stringify(capture(again,id,t))))
  const control=compare(file,capture(again,id,0))
  assert.equal(control.changed.length,0)
  assert.deepEqual(a.events,again.events)
  const who=a.roster.find(p=>p.id===pass.player)
  const profile=config.teams[who.team].roster.find(p=>p.number===who.number)
  const from=profile.lead
  profile.lead=.75
  const b=opening(config),current=capture(b,id,t)
  const pair=compare(file,current)
  const rejected=[]
  for(const bad of [{seed:0},{player:'another'},{direction:-1},{hz:30},{kickoff:0},{rows:[]},{tick:-1},
     {rows:[{...before.rows[0],hits:[['touch',12,7,1,0]]},...before.rows.slice(1)]}]){
    assert.throws(()=>compare(JSON.stringify({...before,...bad}),current))
    rejected.push(Object.keys(bad)[0])
  }
  const atFirst=pair.first
  const differentHits=before.rows.filter((r,i)=>JSON.stringify(r.hits)!==JSON.stringify(current.rows[i].hits)).length
  const differentMovement=before.rows.filter((r,i)=>r.x!==current.rows[i].x||r.y!==current.rows[i].y).length
  const differentAction=before.rows.filter((r,i)=>r.action!==current.rows[i].action).length
  assert.equal(file,JSON.stringify(capture(a,id,t)))
  rows.push({seed,id,source:pass.player,lead:[from,profile.lead],rows:before.rows.length,bytes:Buffer.byteLength(file),
    selfChanges:control.changed.length,first:atFirst,changed:pair.changed.length,unchanged:before.rows.length-pair.changed.length,
    differentHits,differentMovement,differentAction,rejected,anchor:t,
    recorded:before.rows[t].hits,current:current.rows[t].hits})
}
console.log(JSON.stringify(rows,null,2))
