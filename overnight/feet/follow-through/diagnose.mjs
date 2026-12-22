import { readFileSync,writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const root = pathToFileURL(process.cwd()+'/')
const {index, movement, play, peak, substeps} = await import(new URL('research/phase1/feet/feet.mjs',root))
const {DT, RADIUS} = await import(new URL('src/physics/types.ts',root))
const get = name => JSON.parse(readFileSync(new URL(name+'.json',import.meta.url)))
const axes = ['x','y','z'], parts=['toe','heel','ankle']
const distance = (a,b) => Math.hypot(...axes.map(axis=>a[axis]-b[axis]))
const max = xs => xs.length ? Math.max(...xs) : null
const data = {}
// No changed controller or additional start. Compare the frozen actual path to ordinary locomotion.
for (const group of ['dev','challenge','validation','fresh']) {
 const {mode,rows} = get(group)
 const actual = []
 for (const {input,name,candidate:c,stride:s,plant:p} of rows) {
  const frames = movement(input, mode), baseline = movement(input,'stride')
  const f = index(input.side), launch = input.launch*substeps
  const requestEnd = launch+Math.round(.80/DT)
  const sameRoot = frames.every((a,k)=>a.x===baseline[k].x && a.vx===baseline[k].vx && a.phase===baseline[k].phase)
  const sameSupport = frames.every((a,k)=>JSON.stringify(a.boots[1-f])===JSON.stringify(baseline[k].boots[1-f]))
  assert.ok(sameRoot && sameSupport)
  const track = (frames,k,part) => frames[k].boots[f][part]
  const residual = k => max(parts.map(key=>distance(track(frames,k,key),track(baseline,k,key))))*1000
  const change = (fs,k) => max(parts.map(key=>Math.hypot(...axes.map(axis=>
    (track(fs,k+1,key)[axis]-2*track(fs,k,key)[axis]+track(fs,k-1,key)[axis])/DT))))
  const landing = frames.findIndex((a,k)=>k>launch+peak && a.boots[f].plant && !frames[k-1].boots[f].plant)
  const recovered = Math.round(c.rejoin/DT)+launch
  const markerError = max(frames.slice(recovered).map((_,i)=>residual(recovered+i)))
  assert.ok(markerError<.00001)
  const h=c.contacts[0]
  let otherGap,opposite
  if (h) {
   const k=h.k, other = 1-index(h.side)
   const ball = {...h.position,z:h.position.z+RADIUS}
   const point = part => Object.fromEntries(axes.map(axis=>{
    const a=frames[k].boots[other][part][axis], b=frames[k+1].boots[other][part][axis]
    return [axis,a+(b-a)*h.fraction]
   }))
   otherGap = 1000*(Math.min(...['toe','heel'].map(key=>distance(ball,point(key))))-RADIUS-.055)
   opposite = frames[k].boots[other].plant && frames[k].boots[other].plant===frames[k+1].boots[other].plant
  }
  for (const v of c.contacts) {
    assert.deepEqual(v.fraction===0?v.before:v.at,v.left)
    assert.deepEqual(v.fraction===1?v.after:v.at,v.right)
  }
  actual.push({name,side:input.side,launched:c.launched,qualifies:c.ok,wrong:h && h.side!==input.side,
   wrongOnStride:s.hits>0 && s.side!==input.side,contactSide:h?.side,phaseMs:c.phaseMs,otherGap,
   reasons:c.reasons,held:!!opposite, sameRoot,sameSupport,
   nominalResidualMm:residual(requestEnd), actualRejoin:c.rejoin,markerErrorMmAfter:markerError,
   nominalDv:change(frames,requestEnd), strideDv:change(baseline,requestEnd),
   landingMs:(landing-launch)*DT*1000,plantLagMs:c.plantLagMs,plantShiftMm:c.plantShiftMm,
   landingDv:change(frames,landing),strideLandingDv:change(baseline,landing),
   minContactLengthMs:c.plantMs,nearMm:c.nearMm, rig:c.rig,
   borderline:c.ok && !c.rig.through, overSpeed:c.maxSpeed>12,
   peakBrake:c.exitBrake, brakeVsPlant:c.exitBrake-p.exitBrake,
   visits:c.hits,maxOverlapMm:max(c.contacts.map(v=>-v.gapMm)),zeroSteps:c.contacts.filter(v=>v.fraction===0).length})
 }
 const all = actual, driven=all.filter(r=>r.qualifies && r.launched), active=all.filter(r=>r.launched)
 const summary = list => ({
   n:list.length,
   skipped:list.filter(r=>!r.launched).length,
   wrong:list.filter(r=>r.wrong).length,
   wrongOnStride:list.filter(r=>r.wrong&&r.wrongOnStride).length,
   unsupported:list.filter(r=>r.reasons.includes('unsupported')).length,
   noSupportAcrossHit:list.filter(r=>r.qualifies&&!r.rig.through).length,
   noLockedSpan:list.filter(r=>r.qualifies&&!r.rig.locked).length,
   noLowPointAcrossSpan:list.filter(r=>r.qualifies&&r.rig.spanMm===null).length,
   failDespiteLockedLowPoint:list.filter(r=>r.qualifies&&r.rig.locked&&r.rig.spanMm!==null&&!r.rig.sustained).length,
   overSpeed:list.filter(r=>r.overSpeed).length,
   overBrake:list.filter(r=>r.peakBrake>130).length,
   sameReplant:list.filter(r=>r.plantLagMs===0&&r.plantShiftMm===0).length,
   nominalStillDifferent:list.filter(r=>r.nominalResidualMm>.00001).length,
   worstNominalResidualMm:max(list.map(r=>r.nominalResidualMm)),
   worstNominalDv:max(list.map(r=>r.nominalDv)),
   worstLandingDv:max(list.map(r=>r.landingDv)),
   worstStrideAtSameLanding:max(list.map(r=>r.strideLandingDv)),
   maxRejoin:max(list.map(r=>r.actualRejoin)), maxAfterRejoinMm:max(list.map(r=>r.markerErrorMmAfter)),
   unplantedOnWrong:list.filter(r=>r.wrong&&!r.held).length,
   totalAtKnot:list.reduce((sum,r)=>sum+r.zeroSteps,0)
 })
 data[group]={all:summary(all),active:summary(active),driven:summary(driven),rows:all}
 console.log(group, 'active',JSON.stringify(data[group].active),'driven',JSON.stringify(data[group].driven))
 for (const a of actual) if (a.wrong && a.side==='Right') console.log('wrong',a.name,a.launched,a.wrongOnStride,a.phaseMs,a.otherGap,a.reasons)
}
writeFileSync(new URL('diagnostics.json',import.meta.url),JSON.stringify(data,null,2)+'\n')

// Preserve real failed events and their adjacent samples. Do not edit contacts or merge overlaps.
const cases = [['9861802','Right'],['9861812','Left'],['9861834','Left'],['9861840','Right']]
const out=['start,requested,step,time_s,root_x,root_vx,left_toe_x,left_toe_y,left_toe_z,left_heel_x,left_heel_y,left_heel_z,left_plant,right_toe_x,right_toe_y,right_toe_z,right_heel_x,right_heel_y,right_heel_z,right_plant,ball_x,ball_y,ball_centre_z,contact_in_next_step,fraction,gap_mm,closing_mps']
const fresh = get('fresh')
for (const [name, side] of cases) {
 const row = fresh.rows.find(r=>r.name===name && r.input.side===side)
 const {frames,hits} = play(row.input,fresh.mode)
 assert.equal(hits.length,row.candidate.hits)
 assert.ok(!row.candidate.ok || !row.candidate.rig.through)
 for (let k=hits[0].k-6;k<=hits.at(-1).k+6;k++) {
  const f=frames[k], b=f.ball.position, h=hits.find(h=>h.k===k)
  const values=[name,side,k,k*DT,f.x,f.vx]
  for (const foot of f.boots) values.push(...['toe','heel'].flatMap(key=>axes.map(axis=>foot[key][axis])),Number(!!foot.plant))
  values.push(b.x,b.y,b.z+RADIUS,h?h.side+' '+h.part:'',h?.fraction,h?h.gap*1000:'',h?.closing)
  out.push(values.join(','))
 }
}
writeFileSync(new URL('exceptions.csv',import.meta.url),out.join('\n')+'\n')
