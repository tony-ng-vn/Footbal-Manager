import {tap,lab,control,orig,decode} from './cases.mjs'
import {sweep,attempt} from './split.mjs'
import {report} from './audit.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {rng,ball,v,DT,sha}=lab,{D}=tap,{setup,f}=control
const names=['oblique','third','stationary','active','post','pursuit','jitter','line']
export function pair(seed){
 const q=rng(seed),range=(a,b)=>a+q()*(b-a),sign=()=>q()<.5?-1:1
 const key=names[seed%names.length],speed=range(1.4,7.5),ratio=range(.45,2.8)
 const spin=v(range(-14,14),range(-25,25),range(-40,40))
 const z=q()<.5?0:range(.004,.095),b=ball(v(-speed*ratio,range(-1,1)),spin); b.position.z=z
 const g=range(.0002,.031),u=range(-.28,.28),c=Math.cos(u),s=Math.sin(u)
 const a=f(-D,0,0,speed,range(-.5,.5)),d=D+g,w=range(1.5,8)
 const o=f(d*c,d*s,0,-w*c,-w*s,Math.PI+u,'B')
 const run=(b,...feet)=>setup(b,feet,1,false)
 if(key==='oblique')return [run(b,a,o),run(b,a,{...o,dx:-o.dx,dy:-o.dy})]
 if(key==='third'){
    const vy=range(3,7),h=f(range(-.02,.02),-D-vy*DT*range(.62,.92),0,range(-.4,.4),vy,Math.PI/2,'C')
    return [run(b,a,o,h),run(b,a,o,{...h,y:h.y-.05})]
 }
 if(key==='stationary'||key==='active'){
    const swing=range(1.5,9),moving=f(-D,0,swing,0),solo=ball(v(),spin);solo.position.z=z
    const wall=f(D,0,0,0,0,Math.PI,'B')
    if(key==='stationary')return [run(solo,moving,wall),run(solo,moving,{...wall,dx:1.8*swing})]
    const delayed={...wall,x:D+range(.0001,.004),dy:range(-.4,.4)}
    return [run(solo,moving,delayed),run(solo,moving,{...delayed,x:D+.11})]
 }
 if(key==='post'){
   const p=ball(v(range(.6,3.2),range(-.15,.15)),v(0,0,range(-1,1)))
   p.position=v(15.84-range(.0001,.004),2.05,z)
   const foot=f(p.position.x-D-range(.001,.008),p.position.y,0,speed)
   return [run(p,foot),run(p,{...foot,dx:-speed})]
 }
 if(key==='pursuit'){
   const v0=range(2.5,6),q=ball(v(v0)),closing=range(.003,.048)
   return [run(q,f(-D,0,0,v0+closing)),run(q,f(-D,0,0,v0-closing))]
 }
 if(key==='jitter'){
   const s=structuredClone(q()>.5?orig.stock1160:orig.r91160),p=s[0]
   p.position.x+=range(-.0016,.0016);p.position.y+=range(-.0016,.0016)
   p.velocity.x+=range(-.3,.3);p.velocity.y+=range(-.3,.3);p.spin.z+=range(-1.5,1.5)
   const alt=structuredClone(s),i=s[1].findIndex(p=>p.id==='away-8')
   for(const a of [alt[3].start,alt[3].end]){
     const boot=a[i],x=boot.x-p.position.x,y=boot.y-p.position.y
     boot.x+=.055*x/Math.hypot(x,y);boot.y+=.055*y/Math.hypot(x,y)
   }
   return [s,alt]
 }
 if(key==='line'){
   const speed=range(2,9),travel=range(.2,.8)*DT*speed,dir=sign()
   const p=ball(v(0,dir*speed)); p.position.y=dir*(11.11-travel)
   const dist=range(.0000002,.00015)
   return [1,-1].map(k=>run(p,f(0,dir*(11.11+D-k*dist),0,0,0,-dir*Math.PI/2)))
 }
 throw Error(key)
}
export function rows(mode){
 if(mode==='external')return JSON.parse(readFileSync(process.env.P+'/ball/rounded/witnesses.json')).map(q=>({name:q.key+'-'+q.step,args:decode(q),ref:q.shots.find(s=>s.name==='stock')}))
 assert(['dev','fresh'].includes(mode))
 const n=mode==='dev'?100:32,first=mode==='dev'?9873000:9873700
 return Array.from({length:n},(_,k)=>k+first).flatMap(seed=>pair(seed).map((args,i)=>({name:names[seed%8]+'-'+seed+'-'+i,args,seed,key:names[seed%8],i})))
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) {
 const [tag,mode,partners='no']=process.argv.slice(2),out=process.env.O+'/'+tag+'-'+mode
 const inputs=rows(mode),res={mode,arm:process.env.ARM,n:inputs.length,inputHash:sha(inputs.map(o=>o.args)),trials:{}}
 const candidate=!['reference','caller','both','solver'].includes(process.env.ARM)
 for(const {name,args,ref} of inputs){
   const r=attempt(tap.plain,args)
   if(ref&&process.env.ARM==='reference')assert.equal(r.raw,ref.outHash)
   res.trials[name]={input:sha(args),...r}
 }
 const trips=Object.keys(res.trials).filter(k=>res.trials[k].fault)
 console.error(res.arm,mode,inputs.length,'guards',trips.length,trips.slice(0,4),'max groups',Math.max(...Object.values(res.trials).map(t=>t.groups)))
 if(candidate) {
   const stats=sweep(inputs,partners==='yes')
   res.splits=stats
   const log=await report(inputs,1,out,true)
   res.audit=log
   console.error('runs',stats.runs,'bad',stats.bad.length,stats.bad.slice(0,2),'sym',stats.symmetries.length,stats.symmetries.slice(0,1),'order changes',stats.by.map(t=>t.diff),'flags',log.notes.length,log.notes.slice(0,4),'drift',log.drift.length,log.drift.slice(0,2))
   console.error('audit',log.max)
 }
 writeFileSync(out+'.json',JSON.stringify(res))
}
