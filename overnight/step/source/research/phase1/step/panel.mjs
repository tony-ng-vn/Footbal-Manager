// One previously selected actual pass. Compare in order, including all
// players. A primary miss remains a miss if the issued command runs longer.
import assert from 'node:assert/strict'
import { incident, lab, hash, cases } from './archive.mjs'
import { compare } from './study.mjs'
import { audit } from './audit.mjs'
import { save, brief, measured } from './checks.mjs'

export const modes=['gait','zero','once','retry','confirm']
const {norm,sides}=lab.sweep
const vec=(a,b)=>({x:(b.x-a.x)*120,y:(b.y-a.y)*120,z:(b.z-a.z)*120})
function actionCheck(x,r,rows) {
  const h=r.firstSurface, launch=r.launches.find(t=>t.player===x.actor)
  const first=rows.find(v=>v.b.weights.Kick>0)
  const timing=first?{firstPositiveEndpoint:(first.s.k+1)/120,firstChord:first.s.k}:null
  if (first) {
    assert(launch)
    assert(first.s.k-launch.k>=36)
    assert.equal(first.b.activeLeg,launch.foot)
  }
  if (!h) return {timing,event:null}
  const {a,b,s}=rows.at(-1)
  assert.equal(s.k,h.k)
  if (h.player!==x.actor || !h.incident || h.side==='body' || !sides.includes(h.side))
    return {timing,event:{reason:h.reason,player:h.player,side:h.side,region:h.region,time:h.time}}
  const i=sides.indexOf(h.side),p=lab.actor.interpolate(a,b,h.fraction)
  const toe=vec(a.boots[i].toe,b.boots[i].toe)
  const forward=lab.gait.local(p,toe.x,toe.y).forward
  const materialForward=lab.gait.local(p,h.velocity[0],h.velocity[1]).forward
  const age=launch?h.time-launch.tick/20:null
  const errors={
    incidental:!launch || i!==launch.foot,
    outsideWindow:age===null || Math.abs(age-.55)>8/120,
    wrongRegion:h.region!=='forefoot',
    noOppositeAnchor:!h.support?.other.held,
    slowRoot:p.speed<1, slowBall:h.speed<.5, slowToe:forward<3,
    nonclosing:!(h.closing>0), gap:!(Math.abs(h.gapMm)<2),
    downward:h.incident.position.z===0 && h.normal[2]<0,
  }
  return {timing,event:{reason:h.reason,player:h.player,side:h.side,region:h.region,time:h.time,
    tick:Math.floor(s.k/6),substep:s.k%6,k:h.k,f:h.fraction,age,face:h.face,
    gapMm:h.gapMm,rootSpeed:p.speed,incident:h.incident,velocity:h.velocity,normal:h.normal,
    toe,forward,materialForward,closing:h.closing,clearance:h.clearance,errors,
    withheld:['ground response','repeat touches','recovery','exit direction','load']}}
}

export function panel(input) {
  const {x}=input
  const ref=[],traces=new Map()
  let n=0
  const {arms,input:info}=compare(input,modes,{
    inspectStep(s,a,b) {
      const record=hash([s,...[a,b].map(list=>list.map(p=>[p.x,p.y,p.vx,p.vy,p.phase,p.facing,p.gaze]))])
      if (traces.size===0) ref.push(record)
      else assert.equal(record,ref[n],'Different command or flight prefix at '+s.k)
      n++
    },
    trace(rows,r) {
      assert.equal(n,rows.length)
      traces.set(r.mode,rows)
      n=0
    },
  })
  const methods=[],details={}
  const base=traces.get('zero')
  const reference=arms[1]
  for (const r of arms) {
    const rows=traces.get(r.mode)
    const same=rows.every(({a,b},j)=>hash([a.boots,b.boots])===hash([base[j].a.boots,base[j].b.boots]))
    const evidence=actionCheck(x,r,rows)
    const launches=r.launches.map(t=>{
      assert(t.tick/20<r.end.time && t.tick/20>x.release)
      return {leg:sides[t.foot],eta:t.eta,...measured(x,t)}
    })
    const own=r.launches.filter(t=>t.player===x.actor)
    let oppositeChangeMm=0
    for (const [j,row] of rows.entries()) {
      if (!row.b.weights.Kick) continue
      const i=1-row.b.activeLeg
      for (const part of ['ankle','toe','heel'])
        oppositeChangeMm=Math.max(oppositeChangeMm,1000*norm(row.b.boots[i][part],base[j].b.boots[i][part]))
    }
    if (!own.length) assert(same)
    const code=r.motionHash
    if (!details[code]) {
      const record=audit(input,r.mode)
      assert.deepEqual(record.summary,brief(r))
      const {summary,own,comparison,actor,warnings,localWarnings,plantAtCut,plantAtEnd,reasons,chronology}=record
      details[code]={representative:summary.mode,comparison,actor,own,warnings,localWarnings,
        plantAtCut,plantAtEnd,reasons,chronology,longestNoPlantMs:r.kinematics.longestNoPlantMs}
    }
    const surface=r.firstSurface
    const atCut=r.cut && {shoe:r.cut.shoe,body:r.cut.body,marker:r.cut.marker,
      reductionMm:reference.cut.shoe.mm-r.cut.shoe.mm}
    const onTime=!!surface && surface.time<=x.old && surface.reason==='entry' && surface.player===x.actor
    const m=brief(r)
    methods.push({...m,equalOwnBoots:same,oppositeChangeMm,launches,atCut,onTime,...evidence,
      actorAttempts:r.attempts.filter(t=>t.player===x.actor).map(t=>[t.tick,t.eta,t.foot])})
  }
  const release=x.ball
  return {input:info,release,commonPrefix:hash(ref),methods,details}
}

if (import.meta.main) {
  const key=process.argv[2]
  assert(cases.includes(key))
  const result=panel(await incident(key))
  console.log(key,result.input.seed,result.input.actor,result.input.release,result.input.old,result.input.stop)
  for (const m of result.methods) {
    const d=result.details[m.motion]
    console.log(m.mode,m.launches.map(t=>[t.actor,t.tick,t.leg]),m.shoeCut,m.markerCut,
      m.end,m.shoeEnd,m.markerEnd,m.surface?.time,m.marker?.time,m.warning?.time,
      m.timing,d.localWarnings.length,d.plantAtEnd.map(v=>[v.lowMm,v.interval.through]))
  }
  save('panel-'+key,result)
}
