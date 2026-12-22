// Remove delivered tracks only at the independent actuator input. The original
// brain, sensor, stance commands, players and the imposed flight are identical.
import assert from 'node:assert/strict'
import { incident, hash } from './archive.mjs'
import { simulate } from './study.mjs'
import { brief, measured, save } from './checks.mjs'

export function isolate({x},mode='retry') {
  const j=x.ids.indexOf(x.actor)
  const reference=[]
  function read(label,arm,hide) {
    let n=0
    const player=[]
    const r=simulate(x,arm,{hide,inspectStep(s,a,b) {
      const physical=[s,...[a,b].map(rows=>rows.map(p=>[p.x,p.y,p.vx,p.vy,p.facing,p.phase]))]
      if (!reference[n]) reference[n]=hash(physical)
      assert.equal(hash(physical),reference[n++])
      player.push([s.k,b[j].boots,b[j].weights])
    }})
    return {label,...brief(r),actorMotion:hash(player),eyes:r.launches.map(l=>measured(x,l))}
  }
  const gait=read('zero','zero')
  const live=read('delivered',mode)
  const own=live.launches.find(l=>l[0]===x.actor)
  if (!own) return {gait,live,observation:'No activation by this actor'}
  const k=own[1]*6
  const hidden=read('no track for actor',mode,i=>i===j)
  const others=read('no tracks for others',mode,i=>i!==j)
  const later=read('no actor tracks after launch',mode,(i,t)=>i===j && t>k)
  const missing=read('no actor track at launch',mode,(i,t)=>i===j && t===k)
  assert.equal(others.actorMotion,live.actorMotion)
  assert.deepEqual(others.surface,live.surface)
  assert.equal(later.motion,live.motion)
  assert.deepEqual(later.marker,live.marker)
  assert.deepEqual(later.surface,live.surface)
  assert(!hidden.launches.some(l=>l[0]===x.actor))
  if (hidden.intervals===gait.intervals) assert.equal(hidden.actorMotion,gait.actorMotion)
  assert(!missing.launches.some(l=>l[0]===x.actor && l[1]===own[1]))
  assert.notEqual(hidden.private,live.private)
  return {gait,live,hidden,others,later,missing}
}

if (import.meta.main) {
  const key=process.argv[2]
  const result=isolate(await incident(key))
  for (const v of Object.values(result)) console.log(v.label,v.launches,v.shoeCut,v.markerCut,v.surface?.time,v.marker?.time)
  save('sight-'+key,result)
}
