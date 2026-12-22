// Match Feet's low common-vertex test on the existing full-detail boots.
// Inspect the requested ankle independently of any visual reach clamp.
import assert from 'node:assert/strict'
import { lab } from './archive.mjs'

const {sides,norm} = lab.sweep
const {leg,lowHip}=lab.reach.fitted()
const {mesh,pose,point,marker}=lab.actor.actor()
const {position,uv}=mesh.geometry.attributes
const indices=[[],[]]
for (let i=0;i<position.count;i++) {
  if (uv.getY(i)===.125 && uv.getX(i)===(lab.slots.indexOf('boots')+.5)/8)
    indices[+(position.getX(i)<0)].push(i)
}
assert(indices.every(q=>q.length>0))
const vertices=new lab.three.Vector3()
function vertex(i) { return mesh.getVertexPosition(i,vertices).applyMatrix4(mesh.matrixWorld) }

function sample(p,i) {
  pose(p)
  const side=sides[i],b=p.boots[i],hip=point(side+'UpLeg'),ankle=point(side+'Foot')
  let low=Infinity
  const near=new Map()
  for (const j of indices[i]) {
    const v=vertex(j)
    low=Math.min(low,v.y)
    if (Math.abs(v.y)<=.003) near.set(j,[v.x,v.z])
  }
  const requested=norm(hip,b.ankle), posed=norm(hip,ankle)
  assert(posed<=leg+1e-6)
  return {side,anchor:b.plant??null,near,lowMm:1000*low,clearanceMm:1000*b.clearance,
    requestedExcessMm:1000*(requested-leg),posedExcessMm:1000*(posed-leg),
    ankleResidualMm:1000*norm(ankle,b.ankle),toeResidualMm:1000*norm(marker(side,'toe'),b.toe),
    heelResidualMm:1000*norm(marker(side,'heel'),b.heel)}
}
function held(rows) {
  const first=rows[0]
  const locked=!!first.anchor && rows.every(p=>p.anchor===first.anchor)
  let best=null
  for (const [j] of first.near) {
    const path=rows.map(p=>p.near.get(j))
    if (path.some(v=>!v)) continue
    const span=i=>Math.max(...path.map(v=>v[i]))-Math.min(...path.map(v=>v[i]))
    const driftMm=1000*Math.hypot(span(0),span(1))
    if (!best || driftMm<best.driftMm) best={vertex:j,driftMm}
  }
  return {locked,best,through:locked && !!best && best.driftMm<=5,
    worstLowMm:Math.max(...rows.map(v=>Math.abs(v.lowMm)))}
}

export function supportAt(rows,n) {
  const {a,b,s,until}=rows[n]
  const p=lab.actor.interpolate(a,b,until)
  const poses=new Map(rows.map(v=>[v.s.k,v.a]))
  // Full right endpoint was issued before checking this interval. Do not
  // manufacture k+2 ... k+4 if the trajectory has already stopped.
  poses.set(s.k+1,b)
  return sides.map((_,i)=>{
    const l=sample(a,i),r=sample(b,i),v=sample(p,i)
    const {near,anchor,...instant}=v
    const span=Array.from({length:8},(_,d)=>poses.get(s.k-3+d))
    return {...instant,nearVertices:near.size,interval:held([l,r]),
      longer:span.every(Boolean)?held(span.map(p=>sample(p,i))):null}
  })
}

function positionAudit(p,i) {
  const q=p.boots[i], hip=point(sides[i]+'UpLeg'), ankle=point(sides[i]+'Foot')
  const {forward,left}=lab.gait.local(p,q.ankle.x-p.x,q.ankle.y-p.y)
  const simple=Math.hypot(forward,left-(i?-.10:.10),q.ankle.z-lowHip)
  return {lowHipExcess:1000*(simple-leg),posedHipRequestExcess:1000*(norm(hip,q.ankle)-leg),
    actualLegExcess:1000*(norm(hip,ankle)-leg),ankleResidual:1000*norm(q.ankle,ankle),
    toeResidual:1000*norm(q.toe,marker(sides[i],'toe')),heelResidual:1000*norm(q.heel,marker(sides[i],'heel'))}
}
const velocity=(v,w)=>({x:120*(w.x-v.x),y:120*(w.y-v.y),z:120*(w.z-v.z)})
const magnitude=lab.markers.magnitude
function max(bag,key,v,k,side,part) {
  if (!bag[key] || bag[key].value<v) bag[key]={value:v,k,side,part}
}

// Kinematics are chords of the applied motion, including the complete
// precomputed right endpoint at the hit. Avoid a duplicate at the split.
export function motionAudit(rows) {
  const whole={},during={},prior=[{},{}]
  const intervals=[],predict=[]
  let last=-1,open
  for (const {s,a,b} of rows) {
    const k=s.k
    if (k===last) continue
    last=k
    const active=!!(a.weights.Kick || b.weights.Kick)
    const bags=active?[whole,during]:[whole]
    const grounded=b.boots.map(v=>!!v.plant)
    if (!grounded.some(Boolean)) {
      if (!open) {open={start:k+1,end:k+1};intervals.push(open)}
      open.end=k+1
    } else open=undefined
    pose(b)
    for (const [i,side] of sides.entries()) {
      for (const [key,v] of Object.entries(positionAudit(b,i)))
        for (const bag of bags) max(bag,key+'Mm',v,k+1,side)
      for (const part of ['toe','heel','ankle']) {
        const v=velocity(a.boots[i][part],b.boots[i][part]),prev=prior[i][part]
        for (const bag of bags) {
          max(bag,'speed',magnitude(v),k,side,part)
          if (prev) {
            max(bag,'deltaV',norm(v,prev),k,side,part)
            if (part==='toe') {
              const brake=120*lab.gait.local(a,prev.x-v.x,prev.y-v.y).forward
              max(bag,'toeBraking',brake,k,side,part)
            }
          }
        }
        prior[i][part]=v
      }
    }
    if (active && k%6===0) predict.push({k,phase:a.phase,cadence:a.cadence,weight:a.weights.Kick,
      left:a.boots[0].clearance*1000,right:a.boots[1].clearance*1000,plant:a.boots.map(q=>!!q.plant)})
  }
  return {whole,during,intervals,predict}
}
