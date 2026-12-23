import assert from 'node:assert/strict'
import { incident, lab, hash } from './archive.mjs'
import { simulate } from './study.mjs'
import { save, brief } from './checks.mjs'
import { motionAudit, supportAt } from './support.mjs'

// The first global warning already vetoes a fully physical interpretation.
// Search each additional pair separately, including a local receiver warning
// that an earlier obstruction far from the ball could otherwise obscure.
function pairObserver(x) {
  const probe=lab.links.limbScreen(lab.actor.actor())
  const pairs=new Map()
  return {
    step(s,a,b) {
      for (let i=1;i<a.length;i++) for (let j=0;j<i;j++) {
        const key=i*a.length+j
        if (pairs.has(key)) continue
        const v=probe({ids:[x.ids[j],x.ids[i]]},s,[a[j],a[i]],[b[j],b[i]])
        if (!v) continue
        const time=(s.k+v.fraction)/120
        pairs.set(key,{...v,k:s.k,time,receiver:i===x.ids.indexOf(x.actor)||j===x.ids.indexOf(x.actor)})
      }
    },
    rows(t) { return [...pairs.values()].filter(v=>v.time<=t).sort((a,b)=>a.time-b.time) },
  }
}

function clockReadings(trigger,rows) {
  if (!trigger) return null
  return trigger.check.map((forecast,j)=>{
    const k=trigger.k+60+6*j
    const r=rows.find(v=>v.s.k===k && v.s.lo===0)
    if (!r) return {k,forecast,actual:null}
    const p=r.a
    const phase=(trigger.phase+trigger.cadence*forecast.ms/1000)%1
    const delta=((phase-p.phase+1.5)%1)-.5
    return {k,forecast,projectedPhase:phase,phaseErrorCycles:delta,actual:{phase:p.phase,
      bodyCadence:p.cadence,plant:p.boots.map(q=>!!q.plant),clearanceMm:p.boots.map(q=>1000*q.clearance)}}
  })
}

export function audit({x},mode) {
  const observer=pairObserver(x)
  let rows
  const r=simulate(x,mode,{inspectStep:observer.step,trace:q=>{rows=q}})
  const warnings=observer.rows(r.end.time)
  if (r.warning) assert.equal(warnings[0].time,r.warning.time)
  else assert.equal(warnings.length,0)
  const cut=rows.findIndex(v=>v.s.k===x.k && v.s.hi===x.f && v.until===x.f)
  const own=r.launches.find(v=>v.player===x.actor)
  const actor=motionAudit(rows)
  const plantAtCut=cut<0?null:supportAt(rows,cut)
  const plantAtEnd=supportAt(rows,rows.length-1)
  if (plantAtCut) for (const s of plantAtCut) {
    const v=[r.cut.shoe,r.cut.other].find(v=>v.side===s.side)
    assert(Math.abs(s.lowMm-v.lowMm)<1e-6)
  }
  const h=r.firstSurface
  const opposed=h && h.player===x.actor && h.side!=='body'?
    plantAtEnd.find(v=>v.side!==h.side):null
  const reasons=[]
  if (r.warning) reasons.push('earlier player bound')
  if (!h) reasons.push('clear through command')
  else {
    if (h.reason!=='entry') reasons.push(h.reason)
    if (h.player!==x.actor) reasons.push('other actor')
    if (h.time>x.old) reasons.push('later than event')
    if (!own || h.side!==lab.sweep.sides[own.foot]) reasons.push('no matching launch')
    if (h.region!=='forefoot') reasons.push('not forefoot')
    if (!opposed?.interval.through) reasons.push('no anchored low material point')
    if (h.incident?.position.z===0 && h.normal?.[2]<0) reasons.push('downward into ground')
  }
  if (actor.whole.lowHipExcessMm.value>0) reasons.push('low hip reach screen')
  if (actor.whole.posedHipRequestExcessMm.value>0) reasons.push('posed hip reach screen')
  if (actor.whole.speed.value>12) reasons.push('marker speed warning')
  if (actor.whole.toeBraking.value>130) reasons.push('braking warning')
  if (!reasons.length) reasons.push('needs independent dynamic review')
  return {summary:brief(r),warnings,localWarnings:warnings.filter(v=>v.receiver),
    own:own??null,comparison:clockReadings(own,rows),actor,plantAtCut,plantAtEnd,reasons,
    chronology:hash(rows.map(v=>[v.s,v.a.phase,v.b.phase,v.until]))}
}

if (import.meta.main) {
  const key=process.argv[2]
  const input=await incident(key)
  const result=['zero','retry','confirm'].map(mode=>audit(input,mode))
  for (const v of result) {
    console.log(v.summary.mode,v.warnings.length,'local',v.localWarnings.length,v.reasons)
    console.log('cut',v.plantAtCut?.map(p=>[p.lowMm,p.interval.through]),
      'end',v.plantAtEnd.map(p=>[p.lowMm,p.interval.through]))
    console.log('clock',v.comparison?.map(p=>[p.k,p.phaseErrorCycles,p.actual?.plant]))
  }
  save('audit-'+key,result)
}
