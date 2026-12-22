import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { serialize } from 'node:v8'
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href)
const {match,reference}=await load('src/eleven/match.ts')
const {opening}=await load('research/phase1/integration/recording.ts')
const {inspect,instant,impulse,passages}=await load('research/phase1/integration/passage.ts')
const {timeline}=await load('src/match-view/timeline.ts')
const {substeps}=await load('src/small-match/engine.ts')
const {TICK_HZ:hz}=await load('src/types.ts')
const rows=[]
for(const seed of [83167,2201]){
  const cfg=reference(seed),start=performance.now(),a=opening(cfg),ms=performance.now()-start
  const packed=serialize(a).length
  const samples=[...match(cfg,{seconds:a.end/hz})],events=samples.flatMap(s=>s.events)
  const reel=timeline(a)
  assert.deepEqual(events,a.events)
  const impulses=events.filter(impulse)
  let wrong=0,stale=0,changes=0,nextErrors=0,positionError=0,boundaries=0,maxTime=0
  for(const {frame:f} of samples) {
    const t=f.tick
    assert.deepEqual(a.requests[t],f.intents)
    assert.deepEqual(a.frames[t].players,f.players)
    for(const [i,p] of f.players.entries()) {
      const q=inspect(a,p.id,t)
      if(q.request.action!==f.intents[i].action) wrong++
      if(q.request.tick!==t) stale++
      assert.deepEqual(q.contacts,impulses.filter(e=>e.decisionTick===t&&e.player===p.id))
      if(t && samples[t-1].frame.intents[i].action!==f.intents[i].action){
        changes++
        if(inspect(a,p.id,t-1).next?.tick!==t) nextErrors++
      }
      if(t<a.end) assert.deepEqual(q.end,samples[t+1].frame.players[i])
    }
  }
  for(const e of impulses){
    const {step,fraction,boundary}=instant(e)
    if(boundary)boundaries++
    const b=reel.pose(e.time*hz).ball
    positionError=Math.max(positionError,Math.hypot(b.x-e.position.x,b.y-e.position.y))
    maxTime=Math.max(maxTime,Math.abs((e.decisionTick+(step+fraction)/substeps)/hz-e.time))
  }
  const focus=seed===83167?['away-8',221]:['home-10',213]
  const q=inspect(a,...focus)
  rows.push({seed,ms,serializedBytes:packed,players:a.roster.length,decisions:samples.length*a.roster.length,
    wrong,stale,changes,nextErrors,events:events.length,impulses:impulses.length,boundaries,
    maxPositionErrorM:positionError,maxEventTimeErrorS:maxTime,pressured:passages(a).filter(p=>p.pressure).length,
    focus,request:q.request.action,swing:q.request.swing,hits:q.contacts.map(e=>({...instant(e),time:e.time,kind:e.kind,speed:e.speed})),
    first:passages(a)[0]})
}
console.log(JSON.stringify(rows,null,2))
