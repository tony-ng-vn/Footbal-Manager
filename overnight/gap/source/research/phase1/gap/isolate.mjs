// Independent presentation control. Keep the timeline, including the ball, intact.
// Only change which recorded events the original character adapter can see.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { inputs, local, check, mm, sha } from './inputs.mjs'

const data=inputs(), {w}=data
const {reference,match}=await local('src/eleven/match.ts')
const {timeline}=await local('src/match-view/timeline.ts')
const {RADIUS}=await local('src/physics/types.ts')
const hook=registerHooks({resolve(name,ctx,next) {
  return next(name,name==='three' || name.startsWith('three/')
    ?{...ctx,parentURL:pathToFileURL(process.env.TRANSFER_PACKAGE).href}:ctx)
}})
const {matchPlayers,skyAndRed}=await local('src/body/match.ts')
const {gaps}=await local('research/contact/surface.ts')
const {PerspectiveCamera,Vector3}=await import('three')
hook.deregister()

// As in the 400-frame Player Lab opening, keep private sightings alongside
// the public frame, with requests separate from the footage.
const frames=[],events=[],frameHits=[]
let beliefs=[]
for (const sample of match(reference(data.row.seed),{
  seconds:399/20, observe({self,gaze,ball}){beliefs.push({self,gaze,ball})}
})) {
  const {intents,...frame}=sample.frame
  assert.deepEqual(beliefs.map(b=>b.self.id),frame.players.map(p=>p.id))
  frames.push({...frame,beliefs})
  events.push(...sample.events)
  if (sample.frameHits) frameHits.push(...sample.frameHits)
  beliefs=[]
}
assert.equal(frames.length,400)
const cue=events.filter(e=>e.time===w.time && e.player===w.player && e.kind==='touch')
assert.equal(cue.length,1)
const others=events.filter(e=>e!==cue[0])
const source={frames,events,frameHits,seed:data.row.seed}
const reel=timeline(source)
const before=sha(JSON.stringify(source))
const view=reel.pose(w.time*20)
const actor=view.players.findIndex(p=>p.id===w.player)
assert.equal(actor,data.h.index)
check(view.ball.x,w.ball.x)
check(view.ball.y,w.ball.y)
const old=globalThis.fetch
assert.equal(globalThis.document,undefined)
globalThis.fetch=async path=>{
  assert.equal(path,'/motion/actions.bin')
  return new Response(readFileSync('public/motion/actions.bin'))
}
globalThis.document={createElement(name) {
  assert.equal(name,'canvas')
  return {getContext(type) {
    assert.equal(type,'2d')
    return {fillRect(){},fillText(){}}
  }}
}}
try {
  const cast=await matchPlayers(skyAndRed), cam=new PerspectiveCamera(45,1,.1,200)
  function sample(list) {
    cast.prepare(frames,false,{events:list,radius:RADIUS})
    cast.update(view,cam,800,true)
    const mesh=cast.group.children[actor]
    const points=[], v=new Vector3()
    for(let i=0;i<mesh.geometry.attributes.position.count;i++)
      points.push(mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).toArray())
    const pair=gaps(mesh,view.ball,w.incident.position.z)
    const near=pair.reduce((a,b)=>a.physical<b.physical?a:b)
    return {events:list.length,vertices:points.length,allWorldVertices:sha(JSON.stringify(points)),
      side:near.side,nearestMm:mm(near.physical),rightMm:mm(pair[1].physical),
      visibleMm:mm(near.visible),root:mesh.position.toArray()}
  }
  const all=sample(events), without=sample(others), empty=sample([]), only=sample(cue), restored=sample(events)
  assert.deepEqual(restored,all)
  assert.equal(all.allWorldVertices,only.allWorldVertices)
  assert.equal(without.allWorldVertices,empty.allWorldVertices)
  assert.notEqual(all.allWorldVertices,without.allWorldVertices)
  assert.deepEqual(all.root,without.root)
  assert.equal(before,sha(JSON.stringify(source)))
  const baseline=data.trial.find(p=>p.time===w.time)
  for (const [measured,prior] of [[all,baseline.stock],[without,baseline.noEvents]]) {
    check(measured.nearestMm,mm(prior.nearest.physical),.000001)
    check(measured.visibleMm,mm(prior.nearest.visible),.000001)
    assert.equal(measured.side,prior.nearest.side)
  }
  console.log(JSON.stringify({time:w.time,player:w.player,source:before,frames:frames.length,
    all,without,empty,only,restored,unchanged:true},null,2))
} finally {
  globalThis.fetch=old
  delete globalThis.document
}
