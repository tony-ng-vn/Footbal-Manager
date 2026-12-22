// Supplemental verification after selection. No extra motion or judgement
// is supplied to the frozen runner. The trailing window ends at entry.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const load=n=>import(pathToFileURL(resolve(process.env.L,n+'.mjs')))
const {lab,incident}=await load('archive')
const {simulate}=await load('study')
const {brief,save}=await load('checks')
const {sides}=lab.sweep
const key=process.argv[2]
assert(['focal','home','away'].includes(key))
const {x}=await incident(key)
const j=x.ids.indexOf(x.actor)
const panel=JSON.parse(readFileSync(resolve(process.env.S,'results','panel-'+key+'.json')))
const main=panel.methods.find(v=>v.mode==='retry')
const baseline=panel.methods.find(v=>v.mode==='zero')
let rows
const full=simulate(x,'retry',{scan:{radius:Infinity,divisions:4,depth:23,pad:2},trace:a=>{rows=a}})
const h=full.firstSurface
assert.equal(full.motionHash,main.motion)
assert.equal(full.rootBallHash,main.roots)
assert.equal(h.face,main.event.face)
assert.equal(h.reason,'entry')
assert.equal(h.player,x.actor)
assert(h.time>x.old && h.time<(x.tick+1)/20)
assert(Math.abs(h.time-main.end)<1e-7)
const solo=simulate(x,'retry',{hide:i=>i!==j})
const mute=simulate(x,'retry',{hide:i=>i===j})
assert.equal(solo.firstSurface.time,main.end)
assert.equal(solo.firstSurface.face,h.face)
assert.equal(mute.firstSurface,null)
assert.equal(mute.cut.shoe.mm,baseline.shoeCut)
assert.equal(mute.end.shoe.mm,baseline.shoeEnd)
const foot=1-sides.indexOf(h.side)
const actor=lab.actor.actor(),mesh=actor.mesh
const {uv,position}=mesh.geometry.attributes
const v=new lab.three.Vector3()
const ids=[]
for(let i=0;i<uv.count;i++) {
  if (uv.getY(i)===.125 && uv.getX(i)===(lab.slots.indexOf('boots')+.5)/8 &&
    +(position.getX(i)<0)===foot) ids.push(i)
}
assert(ids.length)
const unique=new Map(rows.map(q=>[q.s.k,q]))
const t=h.k+h.fraction
function test(span) {
  const start=t-span
  const times=[start,t]
  for (let k=Math.ceil(4*start);k<4*t;k++) times.push(k/4)
  const samples=[...new Set(times)].sort((a,b)=>a-b)
  let anchor,locked=true
  const trace=samples.map(q=>{
    const k=Math.floor(q)
    const {a,b}=unique.get(k)
    const l=a.boots[foot],r=b.boots[foot]
    if (!anchor) anchor=l.plant
    if (!anchor || anchor!==l.plant || anchor!==r.plant) locked=false
    actor.pose(lab.actor.interpolate(a,b,q-k))
    let low=Infinity
    const points=new Map()
    for (const i of ids) {
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
      low=Math.min(low,v.y)
      if (Math.abs(v.y)<=.003) points.set(i,[v.x,v.z,v.y])
    }
    return {k,q,low,points}
  })
  let best=null,common=0
  for (const index of ids) {
    const path=trace.map(r=>r.points.get(index))
    if (!path.every(Boolean)) continue
    common++
    const extent=i=>Math.max(...path.map(q=>q[i]))-Math.min(...path.map(q=>q[i]))
    const driftMm=1000*Math.hypot(extent(0),extent(1))
    if (!best || best.driftMm>driftMm) best={index,driftMm,
      maxHeightMm:1000*Math.max(...path.map(p=>Math.abs(p[2])))}
  }
  return {start:start/120,end:t/120,spanMs:span*1000/120,count:trace.length,
    firstLow:1000*trace[0].low,lastLow:1000*trace.at(-1).low,
    maxAbsLow:1000*Math.max(...trace.map(r=>Math.abs(r.low))),
    locked,common,best,pass:!!(locked && best && best.driftMm<=5)}
}
const trigger=full.launches.find(q=>q.player===x.actor)
const maxExit=[null,null]
let prior
for (const [k,{a,b}] of unique) {
  const vel=b.boots.map((p,i)=>({x:(p.toe.x-a.boots[i].toe.x)*120,y:(p.toe.y-a.boots[i].toe.y)*120}))
  if (prior && k>=trigger.k+66 && k<trigger.k+108) {
    for (const [i,v] of vel.entries()) {
      const brake=120*lab.gait.local(a,prior[i].x-v.x,prior[i].y-v.y).forward
      if (!maxExit[i] || maxExit[i].braking<brake) maxExit[i]={k,side:sides[i],braking:brake}
    }
  }
  prior=vel
}
const through=test(h.fraction), prior50=test(6)
const original=panel.details[main.motion].plantAtEnd[foot]
assert(Math.abs(through.lastLow-original.lowMm)<1e-4)
const out={key,full:brief(full),solo:brief(solo),mute:brief(mute),face:h.face,
  work:full.scans,playerIntervals:x.ids.length*full.checked,clearance:h.clearance,
  side:sides[foot],interval:original.interval,through,prior50,maxExit,
  maxExitEndedAtMs:(h.time-trigger.tick/20)*1000,markerClearanceMm:full.end.marker.mm,
  footNearLimit:full.kinematics.feet,marker:full.firstMarker?.time??null}
console.log(key,h.time,h.face,'opposite',out.side,'through',through,'prior50',prior50,'exit to cut',maxExit)
save('stance-'+key,out)
