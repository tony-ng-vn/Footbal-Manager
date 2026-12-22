import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lab, hash } from './archive.mjs'
import { controller } from './control.mjs'

const {sides,norm,point,centre,radius,parts} = lab.sweep
const rig = lab.material.geometryReader()
const {leg,lowHip} = lab.reach.fitted()

function atCut(s,a,b,f,player) {
  rig.bind(s,a,b)
  const ball = rig.ball(f)
  const shapes = [...sides,'body'].map(side=>{
    const v = rig.surface(f,side)
    return {side,mm:v.gapMm,face:v.face,part:v.region,lowMm:v.lowMm,normal:v.normal}
  })
  const markers = parts.map(([i,part])=>({
    side:sides[i],part,mm:1000*(norm(centre(ball),point(a.boots[i][part],b.boots[i][part],f))-radius),
  })).sort((u,v)=>u.mm-v.mm)
  const [shoe,other] = shapes.slice(0,2).sort((u,v)=>u.mm-v.mm)
  return {time:(s.k+f)/120,k:s.k,f,player,shoe,other,body:shapes[2],
    marker:markers[0],markers,plants:sides.map((side,i)=>({
      side,held:!!a.boots[i].plant && a.boots[i].plant===b.boots[i].plant,
      clearanceMm:1000*lab.sweep.lerp(a.boots[i].clearance,b.boots[i].clearance,f),
    })),ballBottomMm:1000*ball.position.z,ballSpeed:lab.markers.magnitude(ball.velocity)}
}

// An independent screen of measured 120 Hz endpoints from launch of the pass.
// Use the Feet hip test in the moving actor's local coordinates.
function diagnostics() {
  const rows = sides.map(side=>({side,maxSpeed:0,maxDv:0,braking:0,reachExcessMm:0,
    minClearanceMm:Infinity,plantIntervals:0}))
  const prev = []
  let unplanted=0, longest=0
  return {
    step(a,b) {
      if (b.boots.some(q=>q.plant)) unplanted=0
      else longest=Math.max(longest,++unplanted)
      for (const [i,r] of rows.entries()) {
        const l=a.boots[i], h=b.boots[i]
        const v = Object.fromEntries(['x','y','z'].map(axis=>[axis,120*(h.toe[axis]-l.toe[axis])]))
        r.maxSpeed=Math.max(r.maxSpeed,lab.markers.magnitude(v))
        if (prev[i]) {
          r.maxDv=Math.max(r.maxDv,norm(prev[i],v))
          r.braking=Math.max(r.braking,120*lab.gait.local(a,prev[i].x-v.x,prev[i].y-v.y).forward)
        }
        prev[i]=v
        const off = lab.gait.local(b,h.ankle.x-b.x,h.ankle.y-b.y)
        const extent = Math.hypot(off.forward,off.left-(i?-.10:.10),h.ankle.z-lowHip)
        r.reachExcessMm=Math.max(r.reachExcessMm,1000*(extent-leg))
        r.minClearanceMm=Math.min(r.minClearanceMm,1000*h.clearance)
        if (h.plant && h.plant===l.plant) r.plantIntervals++
      }
    },
    result:()=>({feet:rows,longestNoPlantMs:longest*1000/120,leg,lowHip}),
  }
}

export function simulate(x,mode,opt={}) {
  const actor=x.ids.indexOf(x.actor)
  const snapshots=[], launches=[], attempts=[]
  const roots=createHash('sha256'), motion=createHash('sha256'), seen=createHash('sha256')
  const material=lab.bodies.bodies(x,{fixedActors:true,...opt.scan})
  const spheres=lab.markers.markers(x)
  const stats=diagnostics(), controls=[]
  let index=0, cut, end, checked=0, markerStop=false, priorMotorStep=-1
  function options() {
    const i=index++
    const decide=mode==='gait'?null:controller(mode)
    controls.push({leg:null})
    if (!decide) return {}
    return {response:()=> (p,ordinary,k)=>{
      // Time k is a physical endpoint. A request here can only affect
      // motion AFTER k. The next decision outside the window is absent.
      let percept
      if (k%6===0 && k>x.launchK && k/6<x.decisions.length) {
        const d=x.decisions[k/6]
        const b=d.views[i].ball
        percept={receive:d.intents[i].action==='receive',ball:b && {x:b.x,y:b.y,vx:b.vx,vy:b.vy,age:b.age}}
        if (opt.hide?.(i,k)) percept.ball=undefined
        seen.update(JSON.stringify([i,k,percept]))
      }
      const result=decide(p,ordinary,k,percept)
      if (result.attempt) {
        const trial={player:x.ids[i],...result.attempt}
        attempts.push(trial)
        if (trial.foot!==null) {
          launches.push(trial)
          controls[i].leg=trial.foot
        }
      }
      return result
    }}
  }
  const reader={
    read(s,a,b,after) {
      checked++
      for (const [i,p] of b.entries()) {
        for (const q of [a[i],p]) {
          if (q.weights.Kick>0) {
            assert(controls[i].leg!==null)
            q.activeLeg=controls[i].leg
          }
          assert(!q.contact,'A cue would invalidate this test')
        }
      }
      roots.update(JSON.stringify([s,a.map(q=>[q.x,q.y,q.facing,q.phase]),b.map(q=>[q.x,q.y,q.facing,q.phase])]))
      motion.update(JSON.stringify([s.k,b.map(q=>q.boots)]))
      // Only the ball has an extra split at the old event. Do not count
      // the identical full motor chord twice in the movement diagnostics.
      if (s.k!==priorMotorStep) stats.step(a[actor],b[actor])
      priorMotorStep=s.k
      opt.inspectStep?.(s,a,b)
      if (!markerStop) markerStop=spheres.read(s,a,b,after)
      const stop=material.read(s,a,b,after)
      const until=stop?material.result().end.fraction:s.hi
      if (s.k===x.k && !after && until===x.f) cut=atCut(s,a[actor],b[actor],x.f,x.actor)
      if (stop || (after && s.k+1===(x.tick+1)*6)) end=atCut(s,a[actor],b[actor],until,x.actor)
      if (opt.trace) snapshots.push({s,a:a[actor],b:b[actor],until})
      return stop
    },
    result() {
      const m=material.result(), r=spheres.result()
      const h=m.first
      const warning=m.pair && {reason:m.pair.reason,time:m.pair.time,parts:m.pair.parts,distance:m.pair.distance}
      const answer={mode,checked,motionHash:motion.digest('hex'),rootBallHash:roots.digest('hex'),
        privateHash:seen.digest('hex'),attempts,launches,warning:warning??null,
        firstSurface:h,firstMarker:r.first,markerMinimum:r.minimum,nearestAny:r.nearest,
        cut:cut??null,end,kinematics:stats.result(),scans:m.work}
      if (opt.trace) opt.trace(snapshots,answer)
      return answer
    },
  }
  return lab.window.command(x,reader,options)
}

export function compare(input,modes,opt={}) {
  const {x,key,error,refMarkerMm,source}=input
  const pin=hash(x)
  const arms=modes.map(mode=>simulate(x,mode,opt))
  assert.equal(pin,hash(x))
  const gait=arms.find(v=>v.mode==='gait'), zero=arms.find(v=>v.mode==='zero')
  if (gait) {
    assert.ok(Math.abs(gait.cut.marker.mm-refMarkerMm)<.001)
    if (zero) {
      assert.equal(gait.motionHash,zero.motionHash)
      assert.deepEqual(gait.cut,zero.cut)
      assert.deepEqual(gait.end,zero.end)
    }
    for (const arm of arms) {
      if (gait.checked===arm.checked) assert.equal(gait.rootBallHash,arm.rootBallHash)
      if (zero && arm.mode!=='gait' && arm.checked===zero.checked) assert.equal(arm.privateHash,zero.privateHash)
    }
  }
  return {input:{key,seed:x.seed,source,sha256:pin,passer:x.passer,actor:x.actor,actors:x.ids.length,
    release:x.release,old:x.old,intervals:x.pre.length,error,lastTick:x.tick,stop:(x.tick+1)/20},arms}
}
