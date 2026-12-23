// Falsification on the calibration passage only. Rescan every player,
// re-solve each root locally with the integrated ball, then remove the
// artificial split in the flight. No new decision, pose or observation.
import assert from 'node:assert/strict'
import { incident, lab } from './archive.mjs'
import { brief, save } from './checks.mjs'
import { simulate } from './study.mjs'
const {x}=await incident('focal')
const {sides,centre,point,radius,norm,travel}=lab.sweep
const coarse=simulate(x,'retry')
let rows
const fine=simulate(x,'retry',{trace:r=>{rows=r},scan:{radius:Infinity,divisions:4,depth:23,pad:2}})
assert.equal(coarse.motionHash,fine.motionHash)
assert.equal(coarse.rootBallHash,fine.rootBallHash)
assert.deepEqual(coarse.cut,fine.cut)
const h=fine.firstSurface,m=fine.firstMarker
assert.equal(h.reason,'entry')
assert.equal(h.player,x.actor)
assert.equal(h.face,coarse.firstSurface.face)
assert.equal(h.k,m.k)
assert.equal(h.player,m.player)
assert.equal(h.side,m.side)
assert.equal(h.region,m.part)
assert(Math.abs(h.time-coarse.firstSurface.time)<1e-7)
const rig=lab.material.geometryReader()
const {s,a,b}=rows.at(-1)
assert.equal(s.k,h.k)
assert.equal(s.lo,0)
const i=sides.indexOf(m.side)
function bracket(fn,f) {
  let lo=f-.01,hi=f+.01
  const beforeMm=fn(lo),afterMm=fn(hi)
  assert(beforeMm>0 && afterMm<0)
  for(let j=0;j<32;j++) {
    const t=(lo+hi)/2
    if (fn(t)>0) lo=t
    else hi=t
  }
  const fraction=(lo+hi)/2
  return {fraction,time:(s.k+fraction)/120,residualMm:fn(fraction),beforeMm,afterMm}
}
function solve(segment) {
  rig.bind(segment,a,b)
  const shoe=bracket(f=>rig.surface(f,h.side).gapMm,h.fraction)
  const marker=bracket(f=>1000*(norm(centre(rig.ball(f)),point(a.boots[i][m.part],b.boots[i][m.part],f))-radius),m.fraction)
  return {shoe,marker,markerLeadUs:1e6*(shoe.time-marker.time),
    lowMm:rig.surface(shoe.fraction,h.side).lowMm,bodyMm:rig.surface(shoe.fraction,'body').gapMm}
}
const split=solve(s)
assert(Math.abs(split.shoe.time-h.time)<1e-7)
const prev=x.pre.at(-1)
assert.equal(prev.k+1,h.k)
assert.equal(prev.lo,0)
const start=travel(prev.start,1/120)
const continuous=solve({...s,start,end:travel(start,1/120)})
const report={primary:brief(coarse),refined:brief(fine),work:fine.scans,
  distanceCutoff:false,playerIntervals:x.ids.length*fine.checked,
  coarseToFineUs:1e6*(coarse.firstSurface.time-h.time),face:h.face,
  nearestOther:h.clearance,split,continuous,
  changedStartMm:1000*norm(start.position,s.start.position),
  unsplitMinusSplitUs:1e6*(continuous.shoe.time-split.shoe.time),
  chordMarkerLeadUs:1e6*(h.time-m.time)}
console.log(report.playerIntervals,report.face,report.coarseToFineUs,split,continuous,report.unsplitMinusSplitUs)
save('refinement',report)
