// Run from the checkout. Observe short prefixes, never run a second controller.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href)
const { match, reference } = await load('src/eleven/match.ts')
const { record, Archive } = await load('src/eleven/recording.ts')
const { cameraTrack } = await load('src/eleven-view/camera.ts')
const { strip } = await load('src/eleven-view/presentation.ts')
const { Vector3 } = await load('node_modules/three/build/three.module.js')
const { TICK_HZ: hz } = await load('src/types.ts')
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)
const fmt = n => +n.toFixed(4)
const total = 20*hz
const rows = []
for (const seed of [83167,2201]) {
  const config = reference(seed)
  const a = new Archive()
  const start = performance.now()
  for (const packet of record(config, total)) {a.append(packet); break}
  const ms = performance.now() - start
  const samples = [...match(config, {seconds:(total-1)/hz})]
  const frames = samples.map(s=>s.frame)
  assert.deepEqual(samples.flatMap(s=>s.events),a.events)
  const ids = frames[0].players.map(p=>p.id)
  const p = (t,id) => frames[t].players[ids.indexOf(id)]
  const act = (t,id) => frames[t].intents[ids.indexOf(id)]
  let stale = 0, wrong = 0, maxLag = 0, nextWrong=0, changes=0
  for (let t=0; t<total; t++) for (const [i,id] of ids.entries()) {
    const read = a.inspect(t,i)
    if (read.tick !== t) stale++
    maxLag=Math.max(maxLag,t-read.tick)
    if (read.action !== act(t,id).action) wrong++
    if (t && act(t,id).action!==act(t-1,id).action) { changes++; if (read.action!==act(t,id).action) nextWrong++ }
  }
  const contacts=a.events.filter(e=>e.kind==='strike'||e.kind==='touch')
  const receivers=[]
  let pass
  for (const e of a.events) {
    if (e.kind==='control') continue
    if (pass && (e.kind==='touch'||e.kind==='strike') && e.team===pass.team && pass.player!==e.player) {
      const t=e.decisionTick, id=e.player
      const q=frames[t].players.filter(f=>f.team!==e.team).sort((a,b)=>dist(a,p(t,id))-dist(b,p(t,id)))[0]
      const before=t-hz/2, start=Math.max(0,t-3*hz)
      const support=frames.slice(start,t).filter(f=>act(f.tick,id).action==='support')
      const move=frames.slice(start,t).filter(f=>act(f.tick,id).action==='support'&&p(f.tick,id).speed>=1).length
      const after=frames.slice(t+1).find(f=>act(f.tick,id).action!==act(t,id).action)
      receivers.push({id,from:pass.player,passed:fmt(pass.time),tick:t,time:fmt(e.time),kind:e.kind,action:e.action,
        next:after&&[after.tick,act(after.tick,id).action],q:q.id,gap:fmt(dist(q,p(t,id))),
        was:fmt(dist(p(before,q.id),p(before,id))),support:support.length,moving:move})
    }
    pass=e.kind==='strike'&&e.action==='pass'?e:undefined
  }
  const check=seed===83167?['away-8',221]:['home-10',213]
  const trace = [check[1],check[1]+1].map(t=>[t,act(t,check[0]).action,act(t,check[0]).swing,contacts.filter(e=>e.player===check[0]&&e.decisionTick===t).length])
  const row={seed,frames:frames.length,actors:ids.length,events:a.events.length,contacts:contacts.length,decisions:ids.length*total,stale,maxLag,wrong,nextWrong,changes,firstPacketBytes:a.bytes,ms:fmt(ms),trace,receivers}
  if (seed===83167) {
    const ticks=[180,184,192,198,200,220], id='home-2'
    row.run=ticks.map(t=>({t,action:act(t,id).action,x:fmt(act(t,id).target.x),y:fmt(act(t,id).target.y),gap:fmt(dist(p(t,id),frames[t].ball)),speed:fmt(p(t,id).speed)}))
    const section=strip(a,config,180)
    const cam=cameraTrack(section.frames,config.pitch,1.6,'Touchline',1,section.reel.cuts,500)
    let visible=0
    for(let t=180;t<=220;t++) {
      const point=p(t,id)
      const camera=cam(t-section.first)
      if ([0,1.9].every(y=>{
        const v=new Vector3(point.x,y,point.y).project(camera)
        return Math.abs(v.x)<=1 && Math.abs(v.y)<=1 && Math.abs(v.z)<=1
      })) visible++
    }
    row.visible={visible,outOf:41,aspect:1.6}
  }
  rows.push(row)
}
console.log(JSON.stringify(rows,null,2))
