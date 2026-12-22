// Matched player approaches. Only commands and initial geometry vary.
import {writeFileSync,readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {lab,tap} from './cases.mjs'
const {rng,sha,url,DT,sub,length}=lab,{D}=tap
const {stream}=await import(url('src/small-match/engine.ts'))
const {drill,withRunners,pressure,request}=await import(url('research/contact/drills.ts'))
const {O,ARM}=process.env
const freeze=JSON.parse(readFileSync(O+'/FREEZE.json'))
assert(['verified','candidate'].includes(ARM))
const trials=[],sym=[],redirect=(q,s)=>({...q,x:q.x*s,y:q.y*s})
function run(seed,clear,s,reverse){
 const g=rng(seed),speed=5.65+.33*g(),shift=seed%2?(.015+.12*g()):0
 const until=.42+.09*g(),gap=seed%4<2?0:.2*g(),target=clear?1.25:gap
 const q=pressure(true,until,0,speed,shift)
 q.players[1].y=target
 q.seconds=.65
 q.command=(p,t)=>t<until?request({x:s*(p.team?-6:6),y:s*(p.team?target:0)},p.facing,0,'press'):request(p,p.facing,0,'hold')
 const d=withRunners(q,22)
 if(s===-1){
  for(const p of d.players){
   p.x=-p.x;p.y=-p.y;p.vx=-p.vx;p.vy=-p.vy
   p.facing=p.facing>0?p.facing-Math.PI:p.facing+Math.PI
  }
  for(const k in d.ball)d.ball[k]=redirect(d.ball[k],s)
 }
 if(reverse)d.players.reverse()
 const {options,from}=drill(d,seed)
 from.last.player='home-8';from.last.team=0
 const input=sha({from,options,until,s,target}),frames=[],events=[]
 let fault,step=0,min=Infinity,peak=0,minGap=Infinity,atGap,atMin,maxOffset=0,lastFree,deep=0,largestSpeed=0,signedClose=0
 const obs={
   from,
   before(st){for(const [index,a] of st.ankles)maxOffset=Math.max(maxOffset,Math.hypot(a.x,a.y))},
   inspect(k,b,boots,ps){
     step=k
     const i=ps.findIndex(p=>p.id==='home-8'),j=ps.findIndex(p=>p.id==='away-4')
     const a=ps[i],other=ps[j],dx=other.x-a.x,dy=other.y-a.y,dist=Math.hypot(dx,dy)
     const closing=((a.vx-other.vx)*dx+(a.vy-other.vy)*dy)/dist
     if(dist<min){min=dist;atMin=k}
     if(dist>.640001)lastFree=[k,dist,closing]
     signedClose=Math.max(signedClose,closing)
     peak=Math.max(peak,Math.hypot(a.vx,a.vy))
     largestSpeed=Math.max(largestSpeed,length(b.velocity))
     const feet=[]
     for(const index of [i,j]){
      const foot=boots[index],gap=Math.hypot(foot.x-b.position.x,foot.y-b.position.y)-D
      if(b.position.z<=.12 && gap<minGap){minGap=gap;atGap=[k,ps[index].id]}
      if(b.position.z<=.12 && gap<-.002-1e-10)deep++
      feet.push([ps[index].id,foot.x*s,foot.y*s,gap,ps[index].x*s,ps[index].y*s])
     }
     const state={position:redirect(b.position,s),velocity:redirect(b.velocity,s),spin:redirect(b.spin,s)}
     assert.ok([...Object.values(state.position),...Object.values(state.velocity),...Object.values(state.spin)].every(Number.isFinite))
     frames.push([k,state,feet,dist,closing])
   }
 }
 try{for(const sample of stream(options,obs)){
  assert.equal(sample.frame.players.length,22)
  for(const e of sample.events)if(['touch','strike'].includes(e.kind))events.push([e.player,e.kind,e.time,e.speed])
 }}catch(e){if(!/incompatible|unsupported|did not converge/i.test(e.message))throw e;fault=e.message}
 const h=sha([frames,events]),maxTick=Math.max(0,...events.map(t=>events.filter(q=>Math.floor(q[2]/DT)===Math.floor(t[2]/DT)).length))
 return {seed,clear,s,reverse,speed,shift,target,until,step,fault,input,h,min,atMin,minGap,atGap,deep,peak,largestSpeed,maxOffset,signedClose,lastFree,maxTick,events,frames}
}
for(let seed=9887500;seed<9887504;seed++)for(const clear of [false,true]){
 const base=run(seed,clear,1,false)
 trials.push(base)
 for(const [s,reverse] of [[1,true],[-1,false],[-1,true]]){
   const q=run(seed,clear,s,reverse);trials.push(q)
   const align=q.frames.slice(0,base.frames.length)
   const err=k=>Math.max(0,...align.map((p,i)=>length(sub(p[1][k],base.frames[i][1][k]))))
   const order=a=>a.events.map(e=>e.slice(0,2))
   sym.push({seed,clear,s,reverse,same:q.h===base.h,sequence:sha(order(q))===sha(order(base)),sameFault:q.fault===base.fault,
     time:align.length,x:err('position'),v:err('velocity'),spin:err('spin')})
 }
}
const head={arm:ARM,reviewed:freeze.base,source:sha(trials.map(q=>q.input)),runs:trials.length,faults:trials.filter(q=>q.fault).length,sym,
 rows:trials.map(({frames,...r})=>r)}
writeFileSync(O+'/motor-'+ARM+'.json.gz',gzipSync(JSON.stringify({trials,sym}),{level:2}))
writeFileSync(O+'/motor-'+ARM+'.json',JSON.stringify(head,null,2))
console.log(ARM,head.source.slice(0,12),head.runs,'faults',head.faults,'sequence differences',sym.filter(q=>!q.sequence).length,'deep runs',trials.filter(q=>q.deep).length)
for(const x of trials.filter(x=>x.s===1&&!x.reverse))console.log(x.seed,x.clear,x.min,x.minGap,x.step,x.events.length,x.fault??'ok')
