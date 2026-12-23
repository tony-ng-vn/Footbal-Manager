// Headless, deterministic controls with the same surfaces as the two-foot lab.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance } from '../../../src/physics/motion.ts'
import { impact, FOOT_MASS, INERTIA } from '../../../src/physics/strike.ts'
import { MASS, RADIUS, DT } from '../../../src/physics/types.ts'
import { turf } from '../feet/feet.mjs'
import { duel } from '../encounter/duel.mjs'
import { conditions } from '../encounter/study.mjs'
import { starts } from '../encounter/starts.mjs'
import { add, norm, dot, zero, scale, shoe, pitch, resolve, recoil } from './impulse.mjs'
import { solver } from './step.mjs'

const v = (x=0,y=0,z=0) => ({ x,y,z })
const ball = (velocity=v(), spin=v(), z=0) => ({ position:v(0,0,z), velocity, spin })
const near = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b)<=tol, a+' vs '+b)
const same = (a,b) => near(norm(add(a,b,-1)),0)
const cross = (a,b) => v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
const surface = n => shoe('test',n,v(6,.2,-1))

function runner(start,velocity,side=1,id='one') {
  const far = v(5,5,1)
  const pose = dt => ({ x:0,y:id==='one'?0:3,
    boots:[0,1].map(i=>({ heel:far, toe:i===side?add(start,velocity,dt):far })) })
  return { id, a:pose(0), b:pose(DT) }
}
function run(b,paths,parts=1) {
  const {interval,events} = solver(turf,parts), hits = []
  const result = interval(0,b,paths,hits)
  return { ...result, hits, events }
}

test('isolated spin and slip recover the existing finite-mass strike on both sides',()=>{
  for (const sign of [-1,1]) for (const s of [0,12,71]) {
    const b = ball(v(-2,sign),v(1,s,-3),.4), expected = structuredClone(b)
    const c = surface(v(.8,sign*.6))
    assert.ok(impact(expected,c.velocity,c.normal))
    const r = resolve(b,[c])
    assert.equal(r.fault,null)
    same(r.outgoing.velocity,expected.velocity)
    same(r.outgoing.spin,expected.spin)
    near(r.contacts[0].release.load,.65*r.contacts[0].compression.load)
    near(r.ballGain-r.motorWork,r.work)
  }
})

test('frictionless compression matches a free shoe and a unilateral pitch',()=>{
  for (const z of [-1,-.999,-.86,-.5,0,.45,1]) for (const e of [0,.31,.65,1]) {
    const n = v(Math.sqrt(1-z*z),0,z), b = ball(v(-3,2))
    const c = { ...shoe('test',n,add(b.velocity,n,9)), friction:0, restitution:e }
    const r = recoil(b,[c,{ ...pitch('dry',0), friction:0 }])
    assert.ok(!r.fault,r.fault)
    const j = 9*(1+e)/(1/FOOT_MASS+(1-Math.min(0,z)**2)/MASS)
    const [foot,ground] = r.contacts
    near(foot.compression.load+(foot.release?.load??0),j)
    near(ground.compression.load+(ground.release?.load??0),-Math.min(0,z)*j)
    near(dot(n,add(r.outgoing.velocity,foot.free,-1)),9*e)
    assert.ok(r.outgoing.velocity.z>=-1e-10)
  }
})

test('the incoming spin, reaction, work and ordered pitch support have one ledger',()=>{
  const n = v(.8,0,-.6), b = ball(v(-2.4),v(0,-2.4/RADIUS))
  const c = shoe('toe',n,v(7,0,-2)), f = pitch('dry',0)
  const q = resolve(b,[c,f]), s = resolve(b,[f,c])
  assert.equal(q.fault,null)
  assert.equal(s.fault,null)
  same(q.outgoing.velocity,s.outgoing.velocity)
  same(q.outgoing.spin,s.outgoing.spin)
  const [a,t] = q.contacts
  assert.ok(a.prescribed>0 && t.compression.load>0 && t.release.load>0)
  near(q.outgoing.velocity.z,0)
  same(add(a.impulse,t.impulse),scale(add(q.outgoing.velocity,b.velocity,-1),MASS))
  same(add(cross(a.arm,a.impulse),cross(t.arm,t.impulse)),scale(add(q.outgoing.spin,b.spin,-1),INERTIA))
  near(q.motorWork,.5*FOOT_MASS*(dot(c.velocity,c.velocity)-dot(a.free,a.free)))
  near(q.ballGain-q.motorWork,q.work)
  assert.ok(q.work<=0)
})

test('a downward drive into a vertical pinch cannot be normalized into another strike',()=>{
  const r = run(ball(),[runner(v(0,0,.275),v(0,0,-2))])
  assert.match(r.stop.reason,/driver|sustained/)
  assert.equal(r.hits.length,0)
  assert.deepEqual(r.ball,ball())
  assert.equal(r.events[0].outgoing,null)
})

test('a moving shoe strikes a stationary rolling contact, or clears it with no sweep',()=>{
  for (const side of [0,1]) {
    const h = run(ball(),[runner(v(-.16,0,.21),v(6,0,-2),side)])
    assert.equal(h.stop,null)
    assert.equal(h.hits.length,1)
    assert.equal(h.hits[0].side,side?'Right':'Left')
    assert.ok(h.hits[0].fraction>0 && h.events[0].contacts[0].prescribed>0)
    const miss = run(ball(),[runner(v(-.16,.4,.21),v(6,0,-2),side)])
    assert.ok(!miss.stop && !miss.hits.length)
  }
  const clear = run(ball(),[runner(v(-.166,0,.11),zero)])
  assert.ok(!clear.hits.length && !clear.stop)
  near(clear.spans[0].support,MASS*9.81*DT)
})

test('airborne landing, then another surface, are ordered within a step',()=>{
  const b = ball(v(),v(),.001)
  b.velocity.z = -1
  const row = runner(v(-.19,0,.107),v(6))
  const r = run(b,[row])
  assert.equal(r.stop,null)
  assert.equal(r.events[0].contacts[0].name,'pitch')
  assert.equal(r.events[1].contacts[0].name,'one/Right/toe')
  assert.ok(r.events[1].time>r.events[0].time)
  const copy = structuredClone(b)
  advance(copy,turf,r.events[1].time)
  same(copy.position,r.hits[0].incident.position)
  same(copy.velocity,r.hits[0].incident.velocity)
})

test('only a true entry can load, including an interior crossing with both endpoints clear',()=>{
  const r = run(ball(),[runner(v(-.18,0,.11),v(48))])
  assert.equal(r.hits.length,1)
  near(r.hits[0].time,.015/48)
  near(r.hits[0].gap,0)
  const overlap = run(ball(),[runner(v(-.1649,0,.11),v(-2))])
  assert.equal(overlap.stop.reason,'occupied marker')
  assert.equal(overlap.events.length,0)
  const open = run(ball(),[runner(v(-.165,0,.11),v(-2))])
  assert.ok(!open.hits.length && !open.stop)
})

test('two tied markers stop without an arbitrary winner',()=>{
  const x = runner(v(-.17,0,.11),v(4))
  x.a.boots[0].toe = x.a.boots[1].toe
  x.b.boots[0].toe = x.b.boots[1].toe
  const r = run(ball(),[x])
  assert.equal(r.stop.reason,'coincident markers')
  assert.equal(r.events.length,0)
})

test('a sampled velocity change with no elapsed separation cannot earn a duplicate contact',()=>{
  const {interval} = solver(), hits = []
  const first = runner(v(-.19,0,.11),v(3))
  first.b.boots[1].toe = v(-.165,0,.11)
  const one = interval(0,ball(),[first],hits)
  const two = interval(1,one.ball,[runner(first.b.boots[1].toe,v(8))],hits)
  assert.equal(hits.length,1)
  assert.equal(two.stop.reason,'load without resolved release')
  near(two.stop.fraction,0,1e-14)
})

test('an intervening opponent takes the residual, with the same velocity on every partition',()=>{
  const {spec} = [...starts('broad')].find(x=>x.key===9868816 && x.side==='Right')
  const {active,outward} = conditions(spec)
  for (const actors of [active,active.slice().reverse(),outward]) {
    const expected = actors===outward ? ['home-8','away-8'] : ['away-8','home-8']
    for (const n of [1,2,8]) {
      const r = duel(spec.start,actors,undefined,solver(turf,n).interval)
      assert.equal(r.stop,null)
      assert.deepEqual(r.hits.map(x=>x.player),expected)
      assert.ok(r.hits.every(x=>x.k===86 && Math.abs(x.gap)<1e-10))
      const dt = r.hits[1].time-r.hits[0].time
      assert.ok(actors===outward ? dt>.003 && dt<.0032 : dt>4e-5 && dt<6e-5)
    }
  }
})
