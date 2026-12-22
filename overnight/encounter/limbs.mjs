import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const use = file=>import(pathToFileURL(resolve(process.env.R,file+'.mjs')))
const {actor}=await use('actor')
const {starts}=await use('starts')
const {duel}=await use('duel')
const {turn,design,A,B}=await use('design')
const actors=[actor(),actor()]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function scan({start,a,b},name){
 const r=duel(start,[a,b])
 let min=Infinity, minElbow=Infinity, minHand=Infinity, sample
 for(let k=0;k<r.balls.length;k++){
  const [p,q]=[A,B].map((id,i)=>{
   const side=(start.side==='Right') !== (i===1) ? 'Right':'Left'
   const f=r.people[id].poses[k], model=actors[i]
   model.pose(f,r.people[id].config.side)
   const hand=model.point(side+'Hand'), fore=model.point(side+'ForeArm'), tip=model.point(side+'Hand',side==='Right'?.008:-.008,-.105,.025)
   const pt=(u,v,t)=>({x:u.x+t*(v.x-u.x),y:u.y+t*(v.y-u.y),z:u.z+t*(v.z-u.z)})
   return [model.point(side+'Arm'),fore,pt(fore,hand,.33),pt(fore,hand,.67),hand,pt(hand,tip,.5),tip]
  })
  for(let i=0;i<p.length;i++)for(let j=0;j<q.length;j++){
   const d=distance(p[i],q[j])
   if (d<min){min=d;sample=[k,i,j]}
  }
  minElbow=Math.min(minElbow,distance(p[1],q[1]))
  minHand=Math.min(minHand,distance(p[4],q[4]))
 }
 console.log(name,start.side,...[min,minElbow,minHand].map(x=>Math.round(x*1000)),sample.join('/'))
}
scan(turn(design('Right',{lane:.33},{x:.04,y:.68}),.015),'AB')
for (const {key,spec} of starts('dev'))scan(spec,key)
