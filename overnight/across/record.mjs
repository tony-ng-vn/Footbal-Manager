// Independent read of the finished physical recording. No decisions or motion are run here.
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
export const load = path => import(new URL(path,pathToFileURL(process.cwd()+'/')))
export const source = file => load('research/phase1/across/'+file+'.mjs')
const {firstBootCrossing}=await load('src/body/controller.ts')
const {advance}=await load('src/physics/motion.ts')
const {impact}=await load('src/physics/strike.ts')
const {DT,RADIUS}=await load('src/physics/types.ts')
const {turf,incoming,substeps,index,motion}=await load('research/phase1/feet/feet.mjs')
const {digest}=await source('trial')
export const dir=process.env.A
export const verify=process.argv.includes('--verify')
export function store(name,value) {
 const content=Buffer.from(name.endsWith('.gz')?gzipSync(value.map(x=>JSON.stringify(x)).join('\n')+'\n'):JSON.stringify(value,null,2)+'\n')
 if (verify) assert.ok(readFileSync(dir+'/'+name).equals(content),name)
 else writeFileSync(dir+'/'+name,content,{flag:'wx'})
}
const copy = b => ({position:{...b.position},velocity:{...b.velocity},spin:{...b.spin}})
export function proof({trial},q){
 const {frames,hits,input}=trial
 assert.equal(frames.length,241)
 const rejected=[],events=[]
 let i=0
 assert.deepEqual(frames[0].ball,incoming(input))
 const p=frames[0].ball.position
 const atZero=Math.min(...frames[0].boots.flatMap(b=>[b.toe,b.heel]).map(a=>
      Math.hypot(p.x-a.x,p.y-a.y,p.z+RADIUS-a.z)-RADIUS-.055))
 const same=(u,v)=>u.x===v.x&&u.y===v.y&&u.z===v.z
 for(let k=0;k+1<frames.length;k++){
  const a=frames[k],b=frames[k+1],free=copy(a.ball)
  advance(free,turf)
  const c=firstBootCrossing(a.ball.position,free.position,a.boots,b.boots)
  let state=free
  if(c){
   state=copy(a.ball)
   const {fraction:f,side,part,velocity,normal}=c
   advance(state,turf,DT*f)
   const incident=copy(state),applied=impact(state,velocity,normal)
   const time=(k+f)*DT
   if (applied) {
    const h=hits[i++]
    assert.ok(h && h.k===k && h.fraction===f && h.time===time && h.side===side && h.part===part)
    assert.deepEqual(h.incident,incident)
    assert.deepEqual(h.outgoing,state)
    assert.deepEqual(h.velocity,velocity)
    assert.deepEqual(h.normal,normal)
    assert.equal(h.player,a.id)
    assert.equal(h.tick*substeps+h.substep,k)
    const swing=q.launched && input.side===side && (a.weights.Kick>0 || b.weights.Kick>0)
    const phase=(a.phase + f*(b.phase-a.phase+Number(b.phase<a.phase)))%1
    events.push({k,f,time,phase,side,part,swing,activeToe:swing&&part==='toe',
      x:a.x+f*(b.x-a.x),support:1-index(side),trusted:!q.check.cutoff || q.check.cutoff.time>time})
   } else {
    rejected.push({...c,player:a.id,k,time,tick:Math.floor(k/substeps),substep:k%substeps,incident,outgoing:copy(state)})
   }
   advance(state,turf,DT*(1-f))
  }
  assert.ok(same(state.position,b.ball.position)&&same(state.velocity,b.ball.velocity)&&same(state.spin,b.ball.spin),'ball at '+k)
 }
 assert.equal(i,hits.length)
 assert.equal(events[0]?.activeToe??false,q.activeToe)
 assert.equal(events[0]?.trusted??false,q.first)
 if(q.next) assert.ok(events[1].trusted && events[1].time-events[0].time>.1 && q.check.separated<events[1].time)
 if(q.forward) assert.ok(q.first&&q.support.rig.through&&q.follow.root-events[0].x>=.5&&q.recovery.minSpeed>0)
 return {steps:frames.length-1,startGapMm:1000*atZero,events,rejected}
}
export function capture(name,input,arm,rec,q,verified){
 const {frames,hits}=rec.trial
 assert.equal(digest([frames,hits]),q.path)
 const anchors=[],ids=new Map()
 function plant(value){
  if(!value)return null
  if(!ids.has(value))ids.set(value,anchors.push(value)-1)
  return ids.get(value)
 }
 const {decisions,observations,firstSeen,exit}=rec
 const config={id:frames[0].id,side:input.side,arm,pace:input.pace,phase:input.phase,x:0,y:0,angle:0,delay:input.delay}
 const {hits:unused,observations:obs,decisions:acts,...measure}=q
 return {schema:'across/1',name,hz:120,sightHz:20,dt:DT,substeps,radius:RADIUS,bootRadius:.055,
  idle:motion.Right.tracks.Idle.duration,turf,start:input,players:[{config,anchors,observations,decisions,firstSeen,exit}],
  duration:q.elapsed,credibleUntil:q.check.cutoff?.time??q.elapsed,invalid:q.check.cutoff,stop:null,measure,verified,
  frames:frames.map(({ball,boots,...f},k)=>({k,ball,poses:[{...f,y:0,vy:0,speed:f.vx,turnRate:0,acceleration:0,facing:0,
   boots:boots.map(b=>({...b,plant:plant(b.plant)}))}]})),
  hits,rejected:verified.rejected}
}
