import assert from 'node:assert/strict'
import {from,physics,load,save,dist,vec} from './lib.mjs'
const {zero,add,scale,norm,dot,recoil,resolve,shoe,pitch}=await from('contact/impulse')
const {solver}=await from('contact/step')
const {turf}=await from('feet/feet')
const {DT,MASS:m,RADIUS:R}=await physics('types')
const v=(x=0,y=0,z=0)=>({x,y,z}), arr=a=>v(...a)
const make=(velocity=v(),spin=v())=>({position:v(),velocity,spin})
const max=(a,f)=>Math.max(0,...a.map(f))
const matched=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b)
const f=load('receipts/floor-probe.json').rows
let failed=0,refs=0, analyticError=0, sampleError=0
function ideal(b,n,u,mass,e,ref) {
  const c={...shoe('s',n,u),inverse:1/mass,friction:0,restitution:e}
  const r=recoil(b,[c,{...pitch('dry',0),friction:0}])
  if(r.fault){if(++failed<4)console.log(r.fault,{n,u,mass,e});return}
  const j=c=>c.compression.load+(c.release?.load??0)
  const h=j(r.contacts[0]),g=j(r.contacts[1])
  const closing=Math.max(0,dot(n,add(u,b.velocity,-1)))
  const expected=(1+e)*closing/(1/mass+(1-Math.min(0,n.z)**2)/m)
  const ball=add(b.velocity,add(scale(n,expected),v(0,0,-expected*Math.min(0,n.z))),1/m)
  const foot=add(u,n,-expected/mass)
  const gain=(m*(dot(ball,ball)-dot(b.velocity,b.velocity))+mass*(dot(foot,foot)-dot(u,u)))/2
  const err=Math.max(Math.abs(h-expected),Math.abs(g+Math.min(0,n.z)*h),dist(r.outgoing.velocity,ball),
    dist(r.contacts[0].free,foot),Math.abs(gain+.5*expected*closing*(1-e)))
  assert.ok(err<1e-8)
  if(ref)sampleError=Math.max(sampleError,dist(foot,arr(ref.shoe)),dist(ball,arr(ref.ball)),Math.abs(gain-ref.work),Math.abs(h-ref.j_foot),Math.abs(g-ref.j_pitch))
  else {refs++;analyticError=Math.max(analyticError,err)}
}
for(const z of [-1,-.999,-.86,-.5,0,.45,1])for(const mass of [.25,2.5,8])for(const e of [0,.31,.65,1])for(const s of [-2,0,1,9]) {
 const n=v(Math.sqrt(1-z*z),0,z),b=v(-3,2),u=add(add(b,n,s),v(0,3))
 for(const tr of [p=>p,p=>v(-p.x,p.y,p.z),p=>v(-p.y,p.x,p.z)]) ideal(make(tr(b)),tr(n),tr(u),mass,e)
}
const ref=load('receipts/floor-reference.json').cases
for(const [i,x] of f.entries()){
 const d=add(add(x.c.incident.position,v(0,0,R)),arr(x.pos),-1)
 assert.deepEqual(x.id,ref[i].id)
 ideal(x.c.incident,scale(d,1/norm(d)),x.c.velocity,2.5,.65,ref[i])
}
assert.ok(sampleError<1e-8)
console.log('iterations failed',failed,'Frictionless',refs,analyticError,'archived',f.length,sampleError)
function collinear(e=.31,mass=2.5,sign=1) {
 // Track the two adjacent edge gaps directly, avoiding large world offsets.
 const f=[4*sign,-4*sign],gap=[0,.03],rows=[]
 let t=0,b=make(v(-6*sign)), momentum=sign*(-6*m),worst=0
 for(let i=0;i<24;i++){
  const rates=f.map((x,i)=>(b.velocity.x-x)*sign*(i?-1:1))
  const dt=rates.map((x,i)=>x<0?-gap[i]/x:Infinity)
  const j=dt[0]<dt[1]?0:1
  if(!Number.isFinite(dt[j])) break
  t+=dt[j]
  gap[1-j]+=dt[j]*rates[1-j]
  gap[j]=0
  const c={...shoe('test',v(sign*(j?-1:1)),v(f[j])),friction:0,inverse:1/mass,restitution:e}
  const q=recoil(b,[c])
  assert.ok(!q.fault)
  b=q.outgoing
  f[j]=q.contacts[0].free.x
  worst=Math.max(worst,Math.abs(m*b.velocity.x+mass*(f[0]+f[1])-momentum))
  rows.push({i,t,closing:-rates[j],v:b.velocity.x})
 }
 return {rows,worst}
}
const axis={standard:collinear(),reverse:collinear(.31,2.5,-1),above:collinear(.315),elastic:collinear(1),equal:collinear(.31,.43)}
const times=load('receipts/pinch-ideal.json').trace
const timing=max(axis.standard.rows,x=>Math.abs(x.t-times[x.i].predicted_ms/1000))
assert.equal(axis.standard.rows.length,24)
for(const [i,x] of axis.standard.rows.entries())matched(x.t,axis.reverse.rows[i].t,1e-12)
assert.equal(axis.equal.rows.length,2)
assert.equal(axis.elastic.rows.length,5)
assert.equal(axis.above.rows.length,24)
console.log('linear',Object.values(axis).map(r=>r.rows.length),'last ms',axis.standard.rows.at(-1).t*1000,'max dt',timing,'momentum',max(Object.values(axis),x=>x.worst))
function trial(spec,side,parts) {
 const {surface,b,n,u}=spec, marker=add(v(0,0,R),n,-.165)
 const pose=t=>({x:0,y:0,boots:[0,1].map(j=>({toe:side===j?add(marker,u,t):v(0,4,2),heel:v(3,3,2)}))})
 const {events,interval}=solver({...turf,surface},parts),hits=[]
 const r=interval(0,b,[{id:'p',a:pose(0),b:pose(DT)}],hits)
 const e=events[0],shoe=e?.contacts[0]
 return {stop:r.stop?.reason??null,n:hits.length,events:events.length,first:e?.time,
   bearing:!!shoe?.bearing,reset:shoe?.resetRate,free:shoe?.freeRate,exit:shoe?.prescribed,act:e?.motorWork,
   work:e?.work,err:e?.residual,gap:hits[0]?.gap,v:r.ball.velocity,w:r.ball.spin,p:r.ball.position}
}
const cases=[]
for(const z of [-1,-.999,-.86,-.65,-.3,0,.15,.3])for(const yaw of [0,.82,2.35])for(const speed of [.35,7])for(const type of ['rest','roll','slip','reverse'])for(const surface of ['dry','slick','slow']){
 const p=Math.sqrt(1-z*z), n=v(p*Math.cos(yaw),p*Math.sin(yaw),z),t=v(-Math.sin(yaw),Math.cos(yaw))
 const b=type==='rest'?make():make(v(-3,1.5),type==='roll'?v(-1.5/R,-3/R):type==='slip'?v(0,0,10):v(20,34,-25))
 const u=add(add(b.velocity,n,speed),t,type==='slip'||type==='reverse'?4:0)
 const spec={surface,b,n,u}
 const a=trial(spec,0,1),other=trial(spec,1,1),split=trial(spec,0,4)
 assert.deepEqual(a,other)
 const effect={dv:dist(a.v,split.v),dp:dist(a.p,split.p),dw:dist(a.w,split.w),changed:a.n!==split.n||a.stop!==split.stop}
 if(z===-1) assert.ok(a.stop,'vertical jam must fail')
 if(!a.stop){
  assert.ok(a.n>0 && a.exit>=-1e-11 && a.work<1e-8 && Math.abs(a.err)<1e-8 && Math.abs(a.gap)<1e-10)
 }
 cases.push({z,yaw,speed,type,surface,a,split,effect})
}
for(const z of [...new Set(cases.map(x=>x.z)),'all']){
 const t=z==='all'?cases:cases.filter(x=>x.z===z)
 const causes={}
 for(const c of t)causes[c.a.stop??'complete']=(causes[c.a.stop??'complete']??0)+1
 const clean=t.filter(x=>!x.a.stop&&!x.split.stop)
 console.log(z,t.length,JSON.stringify(causes),'split changes',t.filter(x=>x.effect.changed).length,'bearing',clean.filter(x=>x.a.bearing).length,'maxdv',max(clean,x=>x.effect.dv),'work error',max(clean,x=>Math.abs(x.a.err)))
}
save(process.argv[2],{analyticError,sampleError,refs,axis,timing,cases})
