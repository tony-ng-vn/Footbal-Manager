import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href)
const { match, reference } = await load('src/eleven/match.ts')
const { opening, passages, inspect } = await load('research/phase1/integration/passage.ts')
const { cameraTrack } = await load('src/eleven-view/camera.ts')
const { strip } = await load('src/eleven-view/presentation.ts')
const { Vector3 } = await load('node_modules/three/build/three.module.js')
const { TICK_HZ:hz } = await load('src/types.ts')
const result=[]
for (const seed of [83167,2201]) {
  const config=reference(seed)
  const a=opening(config)
  const samples=[...match(config,{seconds:a.end/hz})]
  assert.deepEqual(samples.flatMap(s=>s.events),a.events)
  const plays=passages(a)
  const row={seed,events:a.events.length,plays:plays.length,closing:[]}
  for(const play of plays.filter(p=>p.pressure)) {
    const {player,contact,pass,support}=play
    const tick=contact.decisionTick
    const index=a.roster.findIndex(p=>p.id===player)
    const trace=inspect(a,player,tick)
    assert.equal(trace.contacts[0],contact)
    assert.ok(a.events.includes(pass))
    assert.equal(trace.request.tick,tick)
    assert.equal(trace.request.action,contact.action)
    const actualNext=samples.slice(tick+1).find(s=>s.frame.intents[index].action!==contact.action)?.frame
    let visible=0,exact=0,wrong=0,section,cam
    const start=support??Math.max(0,tick-3*hz)
    for(let t=start;t<=tick;t++) {
      if(!section||t>=section.limit){
        section=strip(a,config,t)
        cam=cameraTrack(section.frames,config.pitch,1.6,'Touchline',1,section.reel.cuts,500)
      }
      const c=cam(t-section.first)
      const point=samples[t].frame.players[index]
      if([0,1.9].every(y=>{
        const v=new Vector3(point.x,y,point.y).project(c)
        return Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1
      })) visible++
      const rec=inspect(a,player,t)
      if(rec.request.tick===t) exact++
      if(rec.request.action!==samples[t].frame.intents[index].action) wrong++
    }
    row.closing.push({player,support,delivery:pass.decisionTick,tick,trace:trace.request.action,
      next:trace.next?.tick,actualNext:actualNext?.tick,nextCorrect:trace.next?.tick===actualNext?.tick,
      ticks:tick-start+1,visible,exact,wrongIfAssumedCurrent:wrong,
      resultFrameDelayMs:Math.round(1e4*((tick+1)/hz-contact.time))/10})
  }
  result.push(row)
}
console.log(JSON.stringify(result,null,2))
