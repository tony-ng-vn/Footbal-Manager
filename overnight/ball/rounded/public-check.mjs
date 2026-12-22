// Reconstruct the gap at the second contact using public step records.
// No source injection, contact traces, stored gaps, or collision helper.
// A first, isolated passive impact changes horizontal boot momentum.
// Rebuild the remainder of that foot's path from the equal-and-opposite
// impulse and the reached ankle limit. Then check where the ball is.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const get=f=>import(pathToFileURL(f).href)
const {stepBall}=await get('src/small-match/rules/contact.ts')
const {passive}=await get('src/small-match/rules/compression.ts')
const {impact}=await get('src/physics/strike.ts')
const {DT,MASS,RADIUS}=await get('src/physics/types.ts')
const {bootRadius}=await get('src/small-match/model.ts')
const {bootHeight}=await get('src/small-match/ankle.ts')
const {advance}=await get('src/small-match/turf.ts')
const {OFFSET}=await get('src/possession.ts')
const at=(a,b,u)=>({x:a.x+u*(b.x-a.x),y:a.y+u*(b.y-a.y)})
const length=a=>Math.hypot(a.x,a.y)
const difference=(a,b)=>({x:a.x-b.x,y:a.y-b.y})
function shape(ball,b) {
 const d=difference(ball.position,b),r=length(d)
 const out=Math.max(0,r-bootRadius),up=Math.max(0,ball.position.z+RADIUS-bootHeight)
 const distance=Math.hypot(out,up)
 return {gap:distance-RADIUS,n:{x:d.x*out/(r*distance),y:d.y*out/(r*distance),z:up/distance}}
}
const cases=JSON.parse(readFileSync(new URL('witnesses.json',import.meta.url)))
const rows=[]
for(const w of cases.filter(t=>t.category==='prior')){
 const args=w.inputs,f=args[3]
 f.spent=new Set(f.spent);f.ankles=new Map(f.ankles)
 for(let i=5;i<args.length;i++)if(args[i]===null)args[i]=undefined
 const r=stepBall(...args)
 assert.equal(r.contacts.length,3)
 const [first,second,third]=r.contacts,i=first.index
 assert.equal(first.kind,'touch')
 assert(first.fraction<second.fraction&&second.fraction===third.fraction)
 const again=[second,third].find(c=>c.index===i)
 assert(again)
 const a=f.start[i],b=f.end[i],u=first.fraction,t=again.fraction
 const prev=structuredClone(first.incident),atFirst=at(a,b,u),entry=shape(prev,atFirst)
 const foot={x:(b.x-a.x)/DT,y:(b.y-a.y)/DT,z:0}
 assert(impact(prev,foot,entry.n,passive.rebound,passive.friction))
 const dv=difference(prev.velocity,first.incident.velocity)
 const off=f.ankles.get(i)??{x:0,y:0}
 const h=(1-u)*DT
 const trial={x:off.x-dv.x*MASS*h/2.5,y:off.y-dv.y*MASS*h/2.5}
 const limit=length(off)**2>.29**2+1e-12?OFFSET:.29
 const scale=Math.min(1,limit/length(trial))
 const actual=difference({x:trial.x*scale,y:trial.y*scale},off)
 const changed={x:b.x+actual.x,y:b.y+actual.y}
 const location=at(atFirst,changed,(t-u)/(1-u))
 const regular=at(a,b,t)
 const current=shape(again.incident,location)
 for(const v of [prev.velocity,prev.spin])for(const k in v)v[k]=Math.fround(v[k])
 advance(prev,{surface:'dry',wind:{x:0,y:0,z:0}},(t-u)*DT)
 const qerr=length(difference(prev.position,again.incident.position))
 const vx=(changed.x-atFirst.x)/h,vy=(changed.y-atFirst.y)/h,n=current.n,vel=again.incident.velocity
 const closing=(vx-vel.x)*n.x+(vy-vel.y)*n.y-vel.z*n.z
 const row={key:w.key,step:w.step,id:args[1][i].id,first:u,second:t,initialGap:entry.gap,withoutRecoil:shape(again.incident,regular).gap,afterRecoil:current.gap,footDisplacement:length(difference(location,regular)),closing,qerr}
 // Only compare to the instrumented receipt once the public calculation is done.
 const open=w.shots.find(s=>s.name==='unified').open[0]
 assert.equal(row.id,open[0]);assert.equal(t,open[1])
 assert(Math.abs(current.gap-open[2])<1e-10&&qerr<1e-10)
 assert(current.gap>0)
 console.log(w.key,w.step,'first gap, ordinary, recoiled um',...[entry.gap,row.withoutRecoil,current.gap].map(x=>(x*1e6).toFixed(5)),'closing',closing.toFixed(7))
 rows.push(row)
}
if(process.argv[2]==='save')writeFileSync(new URL('public-distances.json',import.meta.url),JSON.stringify(rows,null,2)+'\n')
