import {tap,lab,control,turn} from './cases.mjs'
import {panel,one,two,observe,summary} from './probe.mjs'
import {partitioned,attempt,parts} from './split.mjs'
import {writeFileSync} from 'node:fs'
const {v,DT,sha,url}=lab
const {yieldToBall}=await import(url('src/small-match/ankle.ts'))
const D=tap.D
export function geometry(){
 const opposed=two()
 opposed[3].ankles.set(1,{x:.29,y:0})
 const post=one(1,0,0)
 post[0].position=v(15.84,2.05)
 for(const b of [post[3].start,post[3].end]){b[0].x+=15.84;b[0].y+=2.05}
 const angled=one(.2,0,0)
 angled[0].position.z=.005
 angled[3].ankles.set(0,{x:-.29*.8,y:-.29*.6})
 const free=structuredClone(angled);free[3].ankles.clear()
 const slip=one(1,0,0)
 slip[0].velocity.y=.04;slip[0].position.z=.005
 const mirror=structuredClone(slip);mirror[3].ankles.get(0).x=.29
 const measured=panel('record')[3][1]
 return {opposed,post,angled,free,slip,mirror,measured}
}
const fn=await partitioned(1,{probe:true})
const output=[]
for(const [name,args] of Object.entries(geometry())){
 const o=observe(fn,args)
 const q=summary(o),feed=args[3],initial=args[0],initialState=structuredClone(feed)
 const boots=feed.end
 const record={name,q,source:sha(args),events:o.events,ankles:[...feed.ankles],positions:[]}
 for(const [i,p] of feed.ankles){
  const e=o.events.find(e=>e.list.some(x=>x.who===args[1][i].id))
  if(!e)continue
  const hit=e.list.find(x=>x.who===args[1][i].id)
  const h=DT-e.t,dx=(feed.end[i].x-feed.start[i].x)/DT,dy=(feed.end[i].y-feed.start[i].y)/DT
  const ex=p.x+h*(hit.delivered.x-dx),ey=p.y+h*(hit.delivered.y-dy)
  const extra=Math.hypot(ex,ey)-.29
  const before=Math.hypot(initial.position.x-feed.start[i].x,initial.position.y-feed.start[i].y)-D
  const atEnd=o.last?.[i]?.gap
  const final=o.last?.[i],carrier=lab.v(dx,dy),j=final&&lab.scale(lab.sub(final.v,hit.delivered),lab.M)
  const actual=final?Math.hypot(p.x+(final.boot.x-feed.end[i].x),p.y+(final.boot.y-feed.end[i].y))-.29:undefined
  const work=j&&lab.dot(j,carrier),dK=final&&.5*lab.M*(lab.dot(final.v,final.v)-lab.dot(hit.delivered,hit.delivered))
  record.positions.push({i,extra,before,atEnd,ex,ey,actual,j,work,dK,guide:final?.turn})
 }
 if(!q.fault){
   yieldToBall(feed.ankles,boots,o.a.b,args[6])
   for(const x of record.positions){
    const b=boots[x.i]; x.afterYield=Math.hypot(o.a.b.position.x-b.x,o.a.b.position.y-b.y)-D
   }
 }
 console.log(name,q.fault??q.n,'tangent excess, actual, terminal gap, after yield, work delta',record.positions.map(x=>[x.extra,x.actual,x.atEnd,x.afterYield,x.work-x.dK]))
 output.push(record)
}
writeFileSync(process.env.O+'/geometry-'+process.env.ARM+'.json',JSON.stringify(output))
