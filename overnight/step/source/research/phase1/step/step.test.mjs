import test from 'node:test'
import assert from 'node:assert/strict'
import { incident } from './archive.mjs'
import { compare } from './study.mjs'

test('the zero command is unassisted at the fractional split on identical inputs', async () => {
  const x = await incident('focal')
  const r = compare(x, ['gait','zero'])
  const [gait,zero] = r.arms
  assert.equal(gait.motionHash,zero.motionHash)
  assert.deepEqual(gait.cut,zero.cut)
  assert.deepEqual(gait.end,zero.end)
  assert.equal(gait.cut.time,6.050787320338174)
  assert.ok(Math.abs(gait.cut.shoe.mm-396.421845)<.001)
  assert.ok(Math.abs(gait.cut.marker.mm-404.208848)<.001)
  assert.equal(gait.cut.shoe.side,'Right')
  assert.equal(gait.cut.marker.part,'toe')
  assert.equal(gait.end.time,6.1)
  assert.ok(Math.abs(gait.end.marker.mm-232.057)<.001)
  assert.equal(gait.warning.time,4.715341770497051)
  assert.equal(gait.firstSurface,null)
  assert.equal(gait.firstMarker,null)
  assert.equal(r.input.error,0)
  assert.equal(r.input.intervals,162)
  assert.equal(r.input.lastTick,121)
  assert.equal(r.input.actors,22)
  assert.equal(zero.launches.length,0)
})

import { simulate } from './study.mjs'
import { measured } from './checks.mjs'
import { supportAt } from './support.mjs'
import { cases } from './archive.mjs'
const input=await incident('focal')
const {x}=input
const subject=x.ids.indexOf(x.actor)
const mine=v=>v.player===x.actor
const withLaunch=()=>simulate(x,'retry',{hide:i=>i!==subject})

test('only the registered incidents and causal motor prefix are available', async ()=>{
  assert.deepEqual(cases,['focal','short','approach','home','away'])
  await assert.rejects(incident('unregistered'),/Unregistered/)
  assert.equal(x.roots.length,x.k+1)
  assert.equal(x.decisions.length,x.tick+1)
  assert.equal(x.pre.at(-1).hi,x.f)
  assert(!('named' in x || 'cmd' in x || 'outgoing' in x))
  assert(!x.decisions.some(d=>d.intents.some(v=>'player' in v || 'receiver' in v)))
})

test('the existing attempt fails one support check and cannot launch',()=>{
  const r=simulate(x,'once')
  const t=r.attempts.find(mine)
  assert.equal(t.tick,108)
  assert.equal(t.foot,null)
  assert.equal(t.check[0].plant[1],false)
  assert(t.check[0].clearanceMm[1]>2)
  assert.deepEqual(t.check.slice(1).map(v=>v.plant),[[false,true],[false,true]])
  assert.equal(r.launches.length,0)
  assert.equal(r.firstSurface,null)
})

test('a new fresh observation, never the true velocity, admits a left swing',()=>{
  const r=withLaunch()
  assert.equal(r.launches.length,1)
  const t=r.launches[0],e=measured(x,t)
  assert.equal(t.tick,109)
  assert.equal(e.prior,108)
  assert.equal(t.foot,0)
  assert.equal(t.age,0)
  assert.deepEqual(t.check.map(v=>v.plant),[[false,true],[false,true],[false,true]])
  assert(e.residual<1e-10)
  assert(t.eta<=.55)
  assert.ok(Math.abs(r.cut.shoe.mm-88.368089)<1e-5)
  assert.ok(Math.abs(r.cut.marker.mm-82.338985)<1e-5)
  assert.equal(r.cut.shoe.part,'heel')
  assert.equal(r.cut.marker.part,'heel')
})

test('suppressing the delivered actor track removes the gain',()=>{
  const r=simulate(x,'retry',{hide:i=>i===subject})
  assert(!r.launches.some(mine))
  assert.equal(r.firstMarker,null)
  assert.equal(r.firstSurface,null)
  assert.ok(Math.abs(r.cut.shoe.mm-396.421845)<.001)
})

test('gait clocks disagree and veto rather than create a permission',()=>{
  const r=simulate(x,'confirm')
  const t=r.attempts.find(v=>mine(v) && v.tick===109)
  assert.equal(t.proposed,0)
  assert.equal(t.foot,null)
  assert(!t.projected.eligible.includes(t.proposed))
  assert(!r.launches.some(mine))
  assert.equal(r.firstSurface,null)
})

test('the heel entry is later, unsupported and downward, and cannot be credited',()=>{
  let rows
  const r=simulate(x,'retry',{trace:q=>{rows=q}})
  const h=r.firstSurface
  assert.equal(h.reason,'entry')
  assert.equal(h.region,'heel')
  assert.equal(h.side,'Left')
  assert.equal(h.player,x.actor)
  assert.equal(h.face,20684)
  assert(h.time>x.old && h.time<(x.tick+1)/20)
  assert(h.time>r.firstMarker.time)
  assert.equal(h.k,727)
  assert.equal(h.support.other.held,false)
  assert(h.normal[2]<0 && h.incident.position.z===0)
  assert(h.closing>0 && h.clearance.closest.gapMm>29)
  const pair=supportAt(rows,rows.length-1)
  assert(pair.every(p=>!p.interval.through && p.lowMm>50 && p.longer===null))
  assert.equal(r.kinematics.longestNoPlantMs,500)
  assert.equal(rows.filter(v=>v.s.k===x.k).length,2)
  assert.equal(rows.at(-1).until,h.fraction)
})
