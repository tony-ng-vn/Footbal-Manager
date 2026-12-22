import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {direct,source,path,url,version,ball,foot,v,m,r,M,I,scale,add,sub,cross,dot,unit,length,
        audit,material,impact,rng,sha,surface,K,model} from './lab.mjs'

const first=+process.argv[3],count=+process.argv[4]
assert(first>=9866000&&first+count<=9867000&&count<=100)
const {coupled}=await direct()
const tap=url(path)+'?observed'
let compression,loops
const recording=source.includes('  solve()\n  // A loaded')
if(model!=='stock') assert(recording,'Missing compression tap')
const extra=recording?source.replace('  solve()\n  // A loaded',`  solve()
  globalThis.stage(v,w,boots)
  // A loaded`).replace('let residual = 0','globalThis.iteration(); let residual = 0'):source
const hook=registerHooks({load(u,c,next){return u===tap?{shortCircuit:true,source:extra,format:'module-typescript'}:next(u,c)}})
const observe=(await import(tap)).coupled
hook.deregister()
globalThis.stage=(velocity,spin,boots,tolerance)=>{
  compression={ball:ball(velocity,spin),changes:boots.map(p=>({...p.c,change:p.v})),tolerance}
}
globalThis.iteration=()=>{loops++}
const mirror=a=>v(-a.x,a.y,a.z)
const axial=a=>v(a.x,-a.y,-a.z)
const compare=(a,b)=>Math.max(length(sub(a.velocity,b.velocity)),r*length(sub(a.spin,b.spin)))
const errors={},fails=[],families={},sample={},worst={},bad={}
const counts={n:0,loads:0,unloaded:0,passive:0,sticking:0,sliding:0,ballGains:0,maxBallGain:0,
   wallsLoaded:0,newlyLoaded:0,positiveTangentialWork:0,reordered:0,mirrored:0,single:0,minK:0,maxK:-Infinity,maxIterations:0}
const fail=(test,val,data)=>{
  errors[test]=Math.max(val,errors[test]??0)
  const tol=test==='reorder'||test==='mirror'?0:test==='reference'?2e-6:1e-5
  if(!(val<=tol)){
    if(!bad[test]||val>bad[test].val) bad[test]={test,val,...data}
    if(fails.length<12)fails.push([data.seed,data.family,test,val])
    worst[test]=(worst[test]??0)+1
    return true
  }
  return false
}
const result=(name,x)=>{families[name]??={n:0,errors:0};families[name].n++;families[name].errors+=Number(x)}
function test(seed,family,input,cs,walls=[]) {
  const original=sha([input,cs,walls])
  const out=coupled(input,cs,walls)
  assert.equal(original,sha([input,cs,walls]))
  const receipt=audit(input,cs,out,walls)
  const {b,dK,loads}=receipt
  let e={...receipt.errors}
  counts.n++;counts.minK=Math.min(counts.minK,dK);counts.maxK=Math.max(counts.maxK,dK)
  if(receipt.ballK>1e-6)counts.ballGains++
  counts.maxBallGain=Math.max(counts.maxBallGain,receipt.ballK)
  if(receipt.tangentWork>1e-6)counts.positiveTangentialWork++
  for(const h of loads) {
    if(h.Jn<=1e-7){counts.unloaded++;continue}
    counts.loads++
    if(h.wall) counts.wallsLoaded++
    else if(!h.strike)counts.passive++
    if(length(h.vt)>1e-5)counts.sliding++
    else counts.sticking++
  }
  if(cs.length===1&&!walls.length) {
    counts.single++
    const c=cs[0],{mu,e:rebound}=material(c.strike),n=c.normal
    const z=structuredClone(input)
    impact(z,c.foot,n,rebound,mu)
    // Independent scalar effective masses. Never use the trial solver for the oracle.
    const arm=scale(n,-r),relative=sub(c.foot,surface(input,arm))
    const normal=Math.max(0,dot(relative,n))*(1+rebound)*m*M/(m+M)
    const slip=add(relative,n,-dot(relative,n))
    const tangent=scale(slip,Math.min(mu*normal/(length(slip)||1),1/(1/m+1/M+r*r/I)))
    const expected=add(scale(n,normal),tangent)
    e.reference=Math.max(compare(b,z),length(sub(loads[0].J,expected)))
  }
  const other=coupled(input,[...cs].reverse(),[...walls].reverse())
  const mirrored=coupled(ball(mirror(input.velocity),axial(input.spin)),cs.map(c=>({...c,normal:mirror(c.normal),foot:mirror(c.foot)})),walls.map(mirror))
  e.reorder=compare(other.ball,b)
  e.mirror=compare(ball(mirror(mirrored.ball.velocity),axial(mirrored.ball.spin)),b)
  for(const c of out.changes) {
    e.reorder=Math.max(e.reorder,length(sub(c.change,other.changes.find(h=>h.index===c.index).change)))
    e.mirror=Math.max(e.mirror,length(sub(c.change,mirror(mirrored.changes.find(h=>h.index===c.index).change))))
  }
  counts.reordered++;counts.mirrored++
  let stage
  if(recording) {
    compression=null;loops=0
    const observed=observe(input,cs,walls)
    assert.deepEqual(out,observed)
    assert(compression)
    counts.maxIterations=Math.max(counts.maxIterations,loops)
    const x=audit(input,cs,compression,walls)
    const face=x.loads.find(h=>h.wall)
    const fixed=face&&length(face.J)>1e-7*m
    const normal=x.loads.filter(h=>!h.wall).reduce((s,c)=>s+Math.max(0,c.Jn),0)
    const returned=x.loads.filter(h=>!h.wall).reduce((s,c)=>s+Math.max(0,c.Jn)*material(c.strike).e,0)
    const coeff=fixed||normal===0?0:returned/normal
    // Compare with the feasible alternative of scaling *all* compression impulses.
    // Evaluate its kinetic energy via explicit new foot velocities rather than solver terms.
    const k=1+coeff
    const alt=ball(add(input.velocity,sub(x.b.velocity,input.velocity),k),add(input.spin,sub(x.b.spin,input.spin),k))
    let altK=K(alt)-K(input)
    e.compression=Math.max(...Object.values(x.errors))
    e.floor=0;e.separation=0
    for(const [i,a] of x.loads.entries()) {
      if(!a.wall) {
        const f=add(a.foot,a.J,-k/M)
        altK+=(M/2)*(dot(f,f)-dot(a.foot,a.foot))
      }
      const p=loads[i],extra=p.Jn-k*a.Jn
      if(a.Jn>1e-6)e.compression=Math.max(e.compression,Math.abs(a.u1))
      if(a.Jn<1e-7&&p.Jn>1e-6) counts.newlyLoaded++
      e.floor=Math.max(e.floor,-extra)
      if(extra>1e-6)e.separation=Math.max(e.separation,Math.abs(p.u1))
    }
    e.restitution=Math.max(0,altK,dK-altK)
    stage={coeff,altK,compression:x,loops}
  }
  if(!sample[family]) sample[family]={seed,hash:sha(out),velocity:b.velocity,spin:b.spin,dK}
  const data={seed,family,receipt,stage}
  let error=false
  for(const [key,val] of Object.entries(e)) error=fail(key,val,data)||error
  result(family,error)
}
for(let seed=first;seed<first+count;seed++) {
  const R=rng(seed),S=()=>2*R()-1
  const rand=(a,b=a,c=a)=>v(S()*a,S()*b,S()*c)
  const dir=()=>unit(rand(1))
  const normal=angle=>v(Math.cos(angle),Math.sin(angle))
  const a=R()*2*Math.PI,n=normal(a),t=normal(a+Math.PI/2)
  const w=rand(65),velocity=rand(9,9,3),incoming=ball(velocity,w)
  const raw=(N,i,active=R()<.5)=>foot(i,N,add(rand(3,3,1),N,11*R()),active)
  const speed=1+9*R()
  const single=raw(dir(),0,!!(seed%2))
  test(seed,'single',incoming,[single])
  const sign=seed%2===0
  test(seed,'spin',ball(add(scale(t,9*S()),n,2*S()),rand(80)),[foot(0,n,scale(n,speed),sign),foot(1,scale(n,-1),scale(n,-speed),!sign)])
  test(seed,'oblique',incoming,[raw(n,0),raw(normal(a+Math.PI+S()),1)])
  const three=Array.from({length:3},(_,i)=>raw(normal(a+Math.PI*2*i/3+.25*S()),i))
  test(seed,'three',incoming,three)
  const pile=Array.from({length:4+seed%3},(_,i)=>raw(dir(),i))
  test(seed,'3d',incoming,pile)
  test(seed,'wall',incoming,[raw(normal(a+.17*S()),0),raw(normal(a+1.2),1)],[scale(n,-1)])
  test(seed,'squeeze',ball(scale(n,11*S()),w),[raw(n,0,true),raw(scale(n,-1),1,true)])
  const low=10**(-3-seed%9)
  test(seed,'small',ball(scale(velocity,low),scale(w,low)),three.map(c=>({...c,foot:scale(c.foot,low)})))
  test(seed,'weak',ball(v(),v()),[foot(0,n,scale(n,speed),true),foot(1,t,scale(t,low))])
}
const summary={version,first,count,counts,families,errors,worst,fails,failures:Object.values(families).reduce((s,x)=>s+x.errors,0)}
console.log(JSON.stringify({...summary,sample,bad},null,2))
console.error(JSON.stringify(summary))
if(summary.failures)process.exitCode=1
