// Diagnostic only. Enumerate receipt requests before looking at any outcomes.
// Each independent arm transmits just ONE ordinary private signal to the
// original support gate. The envelope has no role in the controller.
import assert from 'node:assert/strict'
import { incident, lab } from './archive.mjs'
import { gate } from './control.mjs'
import { simulate } from './study.mjs'
import { brief, measured, save } from './checks.mjs'

export function envelope({x}) {
  const i=x.ids.indexOf(x.actor)
  const decisions=[]
  const zero=simulate(x,'zero',{inspectStep(s,a) {
    if (s.k%6!==0 || s.lo!==0 || s.k<=x.launchK) return
    const tick=s.k/6,d=x.decisions[tick],b=d.views[i].ball
    const receive=d.intents[i].action==='receive', speed=b?Math.hypot(b.vx,b.vy):null
    const fresh=b?.age===0
    const {eligible,check}=gate(a[i])
    assert(eligible.length<=1)
    decisions.push({tick,receive,fresh,speed,eligible,forecast:check.map(v=>v.plant),
      measurable:receive && fresh && speed>1.5})
  }})
  assert.equal(decisions.length,x.tick-Math.floor(x.launchK/6))
  assert.equal(new Set(decisions.map(v=>v.tick)).size,decisions.length)
  const candidates=decisions.filter(d=>d.measurable && d.eligible.length)
  const attempts=candidates.map(d=>{
    let firstBlend,peakWeight=0,actual=[]
    const r=simulate(x,'envelope',{hide:(j,k)=>i!==j || k!==6*d.tick,inspectStep(s,a,b) {
      const p=b[i]
      if (p.weights.Kick>0) {
        firstBlend??=(s.k+1)/120
        peakWeight=Math.max(peakWeight,p.weights.Kick)
      }
      const phase=s.k-6*d.tick
      if ([60,66,72].includes(phase) && s.lo===0)
        actual.push({ms:phase*1000/120,plant:a[i].boots.map(v=>!!v.plant),
          clearanceMm:a[i].boots.map(v=>1000*v.clearance)})
    }})
    assert.equal(r.launches.length,1)
    assert.equal(r.launches[0].foot,d.eligible[0])
    const v=brief(r)
    return {tick:d.tick,leg:lab.sweep.sides[d.eligible[0]],firstBlend:firstBlend??null,peakWeight,
      trigger:measured(x,r.launches[0]),eta:r.launches[0].eta,actual,
      input:!firstBlend?'no motion yet':r.launches[0].eta<=.55?'inside ETA':'early physical bound',
      cutSide:r.cut?.shoe.side,cutNearest:r.cut?.shoe.part,kinematics:r.kinematics,...v}
  })
  const byCut=attempts.filter(v=>v.surface && v.surface.time<=x.old)
  const delayed=attempts.filter(v=>v.surface && v.surface.time>x.old)
  return {actor:x.actor,start:x.release,old:x.old,end:(x.tick+1)/20,zero:brief(zero),decisions,attempts,
    counts:{decisions:decisions.length,freshReceive:decisions.filter(v=>v.measurable).length,
      permitted:candidates.length,active:attempts.filter(v=>v.firstBlend).length,
      byCut:byCut.length,delayed:delayed.length,heldAtSurface:attempts.filter(v=>v.surface?.oppositeHeld).length}}
}

if (import.meta.main) {
  const key=process.argv[2]
  const r=envelope(await incident(key))
  console.log(r.counts)
  for (const v of r.attempts) console.log(v.tick,v.leg,v.input,v.shoeCut,v.markerCut,
    v.surface?.time,v.surface?.region,v.surface?.oppositeHeld,v.actual.map(v=>v.plant))
  save('envelope-'+key,r)
}
