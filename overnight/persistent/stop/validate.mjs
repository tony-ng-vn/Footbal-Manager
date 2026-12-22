// Exact same public calls for each arm. Normalize ID and axes only, never the event history.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {panel,one,observe} from './probe.mjs'
import {tap,lab,control,grid,challenges} from './cases.mjs'
import {pair} from './pairs.mjs'
import {attempt,cmp,parts,partitioned,funcs} from './split.mjs'
const {O,ARM}=process.env
const {rng,sha,v,m,M,I,r,K,dot,add,scale,sub,cross,length,DT,ball}=lab
const {setup,f}=control,D=tap.D
const manifest=JSON.parse(readFileSync(O+'/FREEZE.json'))
assert(['candidate','verified'].includes(ARM))
const full=ARM==='candidate',path=full?process.env.L+'/candidate':process.env.A+'/verified'
const expected=full?manifest.full:JSON.parse(readFileSync(process.env.F+'/FREEZE.json')).full
for(const [file,digest] of Object.entries(expected.files))assert.equal(sha(readFileSync(path+'/'+file,'utf8')),digest)
function fresh(){
 const output=[]
 for(let k=0;k<48;k++){
  const seed=9887000+k,g=rng(seed),roll=(a,b)=>a+g()*(b-a)
  const angle=roll(-.69,.69),u=roll(.04,5.5),slip=roll(-1.5,1.5),axis=roll(-1.1,1.1),clearance=roll(.00005,.022)
  let args,key
  if(k<16){
    key=['oblique','third','stationary','active','post','pursuit','jitter','line'][seed%8]
    args=pair(seed)
  }else if(k<32){
    key='angled'
    const target=ball(v(roll(-1.5,0)*u,slip),v(0,0,roll(-22,22)))
    target.position.z=k%2?.005:0
    const c=Math.cos(angle),s=Math.sin(angle),x=D+clearance
    const front=f(x*c,x*s,0,-u*c,-u*s,Math.PI+angle,'B')
    const rear=f(-D,0,0,u,roll(-.75,.75))
    const dir=k%3===0?1:-1
    args=[0,.002].map(room=>{
      const state=setup(target,[rear,front],1,false)
      const d=.29-room
      state[3].ankles=new Map([[0,{x:dir*d*Math.cos(axis),y:dir*d*Math.sin(axis)}]])
      return state
    })
  }else{
    key='turf'
    const room=[0,.002,roll(1e-7,.00012),.58][k%4]
    const side=k%3===0?slip:0
    const free=one(u,room,u,0,k%5===0,side),alt=structuredClone(free)
    for(const boot of [alt[3].start[0],alt[3].end[0]])boot.x-=clearance
    args=[free,alt]
  }
  for(let branch=0;branch<2;branch++)output.push({name:key+'-'+seed+'-'+branch,args:args[branch],seed,key,branch})
 }
 return output
}
const source={
 dev:()=>grid('pressure'),
 fixed:()=>Object.entries(challenges()).map(([name,args])=>({name,args})),
 external:()=>panel('record').map(([name,args])=>({name,args})),
 fresh,
}
const observed=await partitioned(1,{probe:true})
function audit(input,obs) {
 const flags=[],peak={},counts={},changes=[],where={}
 const note=(name,x,mark,bound=1e-7)=>{
   if(!Number.isFinite(x))throw Error('invalid '+name+' '+x)
   if(!(name in peak)||x>peak[name]){peak[name]=x;where[name]=mark}
   if(x>bound){counts[name]=(counts[name]??0)+1;flags.push([name,x,mark])}
 }
 const tally={toggles:0,presses:0,bind:0,strike:0,slips:0,driverWork:0,passiveGain:0,verified:0,torque:0}
 for(const e of obs.events){
   const P=scale(sub(e.after.velocity,e.before.velocity),m)
   let J=v(),L=v(),energy=K(e.after)-K(e.before),w=0,active=false
   for(const a of e.list){
     const mark=[e.t,a.who]
     note('loadGap',a.gap,mark,0);note('worldGap',a.world,mark,1e-13)
     note('negativeJ',-a.jn,mark)
     note('friction',length(add(a.J,a.normal,-a.jn))-(a.swung?.45:.08)*a.jn,mark)
     if(a.cause)note('nonclosing',a.u,mark,-1e-12)
     if(!a.swung){
       const err=sub(a.delivered,a.expected)
       note('deliveredXY',Math.hypot(err.x,err.y),mark)
       note('closingOut',-a.out,mark)
     }
     if(a.swung)tally.strike++
     if(a.u>=0&&!a.cause){
       const without=dot(sub(add(e.after.velocity,a.J,-1/m),a.prev),a.normal)
       note('unsupported',without,mark)
     }
     active||=a.swung
     if(length(a.R)>1e-12)tally.bind++
     w+=a.work
     J=add(J,a.J);L=add(L,cross(scale(a.normal,-r),a.J))
     energy+=M*.5*(dot(a.expected,a.expected)-dot(a.prev,a.prev))
     changes.push([e.t,a.who,a.gap,a.world,a.u,a.out,a.jn,a.J,a.R,a.work,a.swung,a.cause])
   }
   tally.driverWork+=w
   if(!active){
      note('positivePassiveWork',energy-w,[e.t])
      tally.passiveGain=Math.max(tally.passiveGain,energy-w)
   }
   // A fixed surface can take the difference. Keep those impulses separate.
   const hasFace=(obs.a.frames??[]).some(q=>q[1]===e.t)||Math.abs(e.before.position.x)>15.83
   if(!hasFace){
      note('momentum',length(sub(P,J)),[e.t],1e-6)
      note('angular',length(sub(scale(sub(e.after.spin,e.before.spin),I),L)),[e.t])
      tally.verified++
   }
 }
 for(const l of obs.loads){
   for(const c of l.list)if(c.jn>0){
     tally.presses++
     note('pressureGap',c.gap,[l.t,c.who],0)
     note('openingPressure',c.onset,[l.t,c.who],1e-12)
     const final=l.path?.find(p=>p.j===4&&l.list[p.k].who===c.who)
     tally.driverWork+=final?.w??c.work
     if(length(c.R)>1e-12)tally.bind++
   }
   for(const p of l.path??[])if(p.jn>0)note('pressurePath',p.gap,[l.t,l.list[p.k].who,p.j],0)
 }
 for(const x of obs.ground){
   for(const c of x.list)if(c.jn>0){
     note('turfGap',c.gap,[x.t,c.who],0)
     tally.driverWork+=c.work
     tally.toggles++
   }
 }
 for(const x of obs.stops){
   tally.driverWork+=x.work
   for(const c of x.list)if(c.jn>0)note('internalGap',c.gap,[x.t,c.who],0)
 }
 return {tally,peak,where,counts,flags,changes,stops:obs.stops,ground:obs.ground,loads:obs.loads.map(l=>[l.t,l.h,l.list.map(c=>[c.who,c.gap,c.jn,c.work,c.centre]),l.path]),onsets:obs.onsets}
}
const sort=q=>q.events?.map(h=>h[0]+':'+h[1])
const fmt=p=>JSON.stringify(p,(_,v)=>v instanceof Map||v instanceof Set?[...v]:v)
for(const key of process.argv.slice(2)){
 const data=source[key](),results=[],bad=[],sym=[],faults=[],temporal=[],exceptions=[],counts={},max={},all={},slots=[]
 for(const {name,args} of data){
  const base=attempt(tap.plain,args)
  const ob=observe(observed,args)
  assert.equal(ob.a.hash,base.hash,name+' observer at full step')
  const audit1=audit(args,ob)
  for(const [k,x] of Object.entries(audit1.counts))counts[k]=(counts[k]??0)+x
  for(const [k,x] of Object.entries(audit1.peak))if(!(k in max)||x>max[k][0])max[k]=[x,name,audit1.where[k]]
  for(const [k,x] of Object.entries(audit1.tally))all[k]=(all[k]??0)+x
  const trials=[]
  for(const [n,fn] of funcs){
    const a=n===1?ob.a:attempt(fn,args)
    if(n===1)assert.equal(a.raw,base.raw,name)
    const partners=[]
    for(const [s,rev] of [[1,true],[-1,false],[-1,true]]){
      const b=attempt(fn,args,s,rev)
      if((a.hash!==b.hash)||(a.fault&&sha(a.prefix)!==sha(b.prefix))){
        const q={name,n,s,rev,...cmp(a,b)}
        sym.push(q);partners.push({...q,b})
      }
    }
    const d=cmp(base,a)
    if(a.fault)faults.push([name,n,a.fault,a.groups])
    if(!d.sequence||!d.frames||!d.sameExit)temporal.push([name,n,a.groups,a.events?.length,a.frames?.length,a.exit?.[0]])
    if(d.fault||!d.sameExit||!d.actors||d.deltaV>.01||d.deltaX>.0001)bad.push([name,n,d])
    const v=slots.find(t=>t.n===n)??{n,success:0,guard:0,otherFailure:0,maxGroups:0,x:0,v:0,spin:0,dt:0,changed:0,exit:0}
    if(!slots.includes(v))slots.push(v)
    if(a.fault){if(a.fault.includes('within the physics step'))v.guard++;else v.otherFailure++}
    else v.success++
    if(!d.fault){
      for(const [k,diff] of [['x',d.deltaX],['v',d.deltaV],['spin',d.deltaSpin],['dt',d.deltaT]])if(diff>v[k]){v[k]=diff;v[k+'At']=name}
      if(!d.sequence||!d.frames)v.changed++
      if(!d.sameExit)v.exit++
    }
    v.maxGroups=Math.max(v.maxGroups,a.groups)
    trials.push({n,a,d,partners})
  }
  results.push({name,hash:sha(args),...key==='fresh'?{args}:{},trials,audit1})
 }
 const out={key,arm:ARM,inputs:sha(data.map(a=>a.args)),names:data.length,variants:24*data.length,slots,sym,bad,faults,temporal,max,counts,all}
 const stem=O+'/validation-'+ARM+'-'+key
 writeFileSync(stem+'.json.gz',gzipSync(fmt({out,results}),{level:2}))
 writeFileSync(stem+'.json',JSON.stringify(out,null,2))
 console.log(key,ARM,out.inputs.slice(0,12),out.names,'x24','bad',bad.length,'faults',faults.length,'order/rotation',sym.length,'changes',temporal.length,'errors',counts,'max dv',Math.max(...slots.map(q=>q.v)),'max dx',Math.max(...slots.map(q=>q.x)))
}
