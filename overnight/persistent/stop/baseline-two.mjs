// Independent post-freeze diagnostic. The motor translates at U, its axial
// travel stop is perfectly plastic, and the other boot can recoil freely.
// No surface acceleration, drag, spin or pitch. No tweak to the candidate.
import assert from 'node:assert/strict'
import {writeFileSync, readFileSync} from 'node:fs'
import {lab,tap,control} from './cases.mjs'
import {partitioned,parts,attempt} from './split.mjs'
import {hash} from 'node:crypto'
const {M,m,DT}=lab,{D}=tap
const frozen=JSON.parse(readFileSync(process.env.F+'/FREEZE.json'))
assert.equal(hash('sha256',tap.caller),frozen.full.files['src/small-match/rules/contact.ts'])
assert(process.env.ARM==='verified'&&!process.env.LAB_E&&!process.env.LAB_G&&!process.env.LAB_T)
assert(M===2.5&&m===.43&&DT===1/120)
const U=.2, e=.31, omega=Math.PI/.009, give=.002
const first=(1+e)*M*U/(2*M+m)
const recoil=(M+m)*first/M
const hitBorder=(U-first)*DT,stopBorder=recoil*DT
const near=(a,b,tol=1e-12)=>assert(Math.abs(a-b)<tol, String(a)+' vs '+b)
function reference(r) {
 // A, ball, B. Before an active stop A is a finite mass. After it
 // stops relative to the carrier the support can supply axial impulse.
 let a=U,v=0,b=0,gap=0,t=0,used=0,peak=0
 const rows=[]
 const p=()=>M*a+m*v+M*b, E=()=>.5*(M*a*a+m*v*v+M*b*b)
 const P0=p(),E0=E()
 function fly(end){
   assert(end>=t&&end<=DT)
   gap+=(v-a)*(end-t)
   peak=Math.max(peak,gap)
   used+=(U-a)*(end-t)
   assert(gap>=-1e-14&&used<=r+1e-14)
   t=end
 }
 function update(kind,ja,jb,driver,loss){
   const P=p(),K=E(),before=[a,v,b]
   if(kind==='stop'){
     near(used,r)
     assert(gap>0&&ja===0&&jb===0)
   }else{
     near(gap,0)
     assert(a>v&&ja>0&&jb>0)
     if(driver)near(used,r)
   }
   a+=(driver-ja)/M
   v+=(ja-jb)/m
   b+=jb/M
   near(v,b)
   if(kind!=='stop')assert(v>=a-1e-14)
   const work=driver*U
   near(p()-P,driver)
   near(E()-K,work-loss)
   rows.push({kind,t,gap,used,before,after:[a,v,b],ja,jb,driver,work,loss})
 }
 function againstStop(rebound){
   const c=U-v, dv=(1+rebound)*c
   update('carried',(m+M)*dv,M*dv,(m+M)*dv,.5*(M+m)*(1-rebound**2)*c*c)
 }
 if(r===0)againstStop(e)
 else{
   const reduced=M*(M+m)/(2*M+m)
   update('free',(M+m)*first,M*first,0,.5*reduced*U*U*(1-e*e))
   near(v-a,e*U)
   const reach=r/(U-a)
   if(reach<=DT){
     fly(reach)
     update('stop',0,0,M*(U-a),.5*M*(U-a)**2)
     near(a,U)
     const arrival=t+gap/(a-v)
     near(arrival,r/(U-first))
     if(arrival<=DT){
       fly(arrival)
       // The same residual release budget under test. A alone initiates
       // reloading. B has zero slip and is touching the ball.
       const residual=Math.min(omega*give,U)/(1+omega*arrival)
       const release=Math.sqrt(Math.max(0,e*e-(residual/(U-v))**2))
       assert.equal(release,0)
       againstStop(release)
     }
   }
 }
 fly(DT)
 const sum=k=>rows.reduce((v,q)=>v+q[k],0)
 near(p()-P0,sum('driver'));near(E()-E0,sum('work')-sum('loss'))
 return {r,ballGroups:rows.filter(q=>q.ja>0).length,rows,t,v,a,b,peak,gap,used,
   driver:sum('driver'),work:sum('work'),loss:sum('loss'),dK:E()-E0,dP:p()-P0}
}
const callers=new Map()
for(const n of parts)callers.set(n,await partitioned(n,{ideal:true}))
const rows=[]
for(const reserve of [0,.0001,.0006,hitBorder-1e-6,hitBorder+1e-6,.001,stopBorder-1e-6,stopBorder+1e-6,.002]){
 const oracle=reference(reserve)
 const ball=lab.ball();ball.position.z=.005
 const args=control.setup(ball,[control.f(-D,0,0,U),control.f(D,0,0,0,0,Math.PI,'B')],1,false)
 args[3].ankles=new Map([[0,{x:reserve-.29,y:0}]])
 const trials=[]
 for(const [n,fn] of callers){
   const out=attempt(fn,args)
   for(const [sign,rev] of [[1,true],[-1,false],[-1,true]]){
     const reflected=attempt(fn,args,sign,rev)
     assert.equal(reflected.hash,out.hash)
     assert.equal(reflected.groups,out.groups)
   }
   const times=[...new Set((out.events??[]).map(e=>e[2]))]
   trials.push({n,groups:out.groups,guard:out.fault,times,v:out.b?.velocity.x})
 }
 if(reserve>=stopBorder)for(const q of trials){
   assert.equal(q.groups,1);near(q.v,oracle.v,1e-7)
 }
 if(reserve===0)assert(trials[0].v<U)
 rows.push({oracle,trials})
 console.log((reserve*1e3).toFixed(6),'mm',oracle.rows.map(x=>x.kind+'@'+(x.t*1000).toFixed(6)).join(' '),
   'peak um',(oracle.peak*1e6).toFixed(6),'v',oracle.v,
   'candidate groups',trials.map(q=>q.guard?'X':q.groups).join('/'))
}
const report={model:'hard axial travel stop moving at U, zero normal restitution at that stop',U,m,M,e,give,omega,
 first,recoil,hitBorder,stopBorder,rows}
writeFileSync(process.env.O+'/stop.json',JSON.stringify(report,null,1))
