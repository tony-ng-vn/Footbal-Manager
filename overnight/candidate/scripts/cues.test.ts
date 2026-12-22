import test from 'node:test'
import assert from 'node:assert/strict'
import { session } from './record.ts'
import { cueAt, chapters, timeAt } from './cues.ts'
import { impulse } from '../integration/passage.ts'
import { TICK_HZ as hz } from '../../../src/types.ts'

const lab = session()
const { replay:r, reel } = lab
const [pass, loss] = lab.plays

test('a passer and a rival see different balls at an actual reception', () => {
  const t = timeAt(pass.contact)
  const p = cueAt(r,pass.player,t,9)
  assert.equal(p.tick,121)
  assert.equal(p.sight.kind,'seen')
  assert.equal(p.request.action,'receive')
  assert.equal(p.nearest.id,'home-10')
  assert.equal(p.nearest.visible,false)
  assert.ok(p.nearest.gap < 1.31)
  assert.equal(p.next,10)
  const other = cueAt(r,p.nearest.id,t,9)
  assert.equal(other.tick,p.tick)
  assert.equal(other.sight.kind,'last')
  assert.equal(other.sight.age,.1)
  assert.equal(other.sight.sourceTick,119)
  assert.equal(cueAt(r,pass.player,pass.support!).request.action,'support')
  assert.equal(cueAt(r,pass.player,121).next,9)
  assert.equal(cueAt(r,pass.player,121.99).request.action,'receive')
  assert.equal(cueAt(r,pass.player,122).request.action,'chase')
  assert.equal(cueAt(r,pass.player,timeAt(r.events[10]),10).next,11,'the next control is an event')
})

test('a stale sighting is the original point and public information is labelled', () => {
  const t = timeAt(loss.loss!.take)
  const p = cueAt(r,loss.player,t,15)
  assert.equal(p.sight.kind,'last')
  assert.equal(p.sight.age,.45)
  assert.equal(p.sight.sourceTick,204)
  const i=r.roster.findIndex(a=>a.id===loss.player)
  const last=r.frames[204].beliefs[i].ball!
  assert.deepEqual(p.sight.point,{x:last.x,y:last.y})
  assert.notEqual(p.sight.point!.x,r.frames[213].beliefs[i].ball!.x)
  const missing=cueAt(r,loss.player,222)
  assert.equal(missing.sight.kind,'unknown')
  assert.equal(missing.sight.point,undefined)
  assert.equal(missing.request.action,'scan')
  assert.equal(cueAt(r,loss.player,229).sight.kind,'seen')
  assert.equal(cueAt(r,loss.player,0).sight.kind,'announced')
  assert.equal(cueAt(r,'home-1',28).sight.kind,'announced')
})

test('no invented gaze, no future sight and no substitution from the field', () => {
  const copy=structuredClone(r.frames[121])
  const frames=r.frames.slice()
  const i=r.roster.findIndex(a=>a.id===pass.player)
  frames[121]=copy
  const here={...r,frames}
  copy.beliefs[i].gaze=0
  assert.equal(cueAt(here,pass.player,121).gaze,0)
  copy.beliefs[i].gaze=undefined
  copy.beliefs[i].ball=undefined
  copy.ball.x=800
  const p=cueAt(here,pass.player,121.99)
  assert.equal(p.gaze,undefined)
  assert.equal(p.sight.point,undefined)
  assert.equal(p.sight.kind,'unknown')
  assert.throws(()=>cueAt(here,pass.player,121,13))
})

test('the eight-tick request has no hit, then another request strikes and control follows', () => {
  const stories=chapters(lab)
  assert.equal(stories[0].player,pass.player)
  assert.equal(stories[1].player,loss.player)
  const m=stories.find(s=>s.miss?.player==='home-10')!.miss!
  assert.deepEqual([m.start,m.end],[203,210])
  for (let at=m.start; at<=m.end;at++) {
    const p=cueAt(r,m.player,at)
    assert.ok(p.request.swing>0)
    assert.equal(p.next,15)
    assert.equal(p.latest,14)
  }
  assert.equal(cueAt(r,m.player,211).request.swing,0)
  assert.equal(cueAt(r,m.player,213).request.chosenAt,211)
  assert.equal(cueAt(r,m.player,timeAt(r.events[15]),15).next,16)
  assert.equal(cueAt(r,m.player,timeAt(r.events[16]),16).next,17)
  assert.equal(cueAt(r,m.player,r.end).next,undefined)
})

test('each real impulse uses the active decision, including exact boundaries and tied clocks', () => {
  for (const [index,e] of r.events.entries()) {
    if (!impulse(e)) continue
    const at=timeAt(e)
    assert.equal(cueAt(r,e.player,at,index).tick,e.decisionTick)
    const pos=reel.pose(at).ball
    assert.ok(Math.hypot(pos.x-e.position.x,pos.y-e.position.y)<1e-8)
  }
  // A boundary hit ends one decision while the next request starts.
  const hit={...r.events[15],time:10.7,decisionTick:213}
  const paired={...r,events:[hit,r.events[16]]}
  assert.equal(cueAt(paired,'home-10',214,0).tick,213)
  assert.equal(cueAt(paired,'home-10',214,0).next,1)
  assert.equal(cueAt(paired,'home-10',214,1).tick,214)
  assert.equal(cueAt(paired,'home-10',214).latest,1)
  assert.equal(cueAt(paired,'home-10',214-1e-6).latest,-1)
  assert.equal(hz,20)
})
