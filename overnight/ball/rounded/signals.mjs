// Evaluate local normals, physical separation, compliance and spring loading
// on sides, both seams and a moving rim. No motion integration in this panel.
import {load,save,DT,H,RADIUS as R,D,BR,give,mag,minus,scale,v,url} from './probe.mjs'
import {sample} from './reference.mjs'
import {saveRaw,boot,ball,rng} from './controls.mjs'
const [,,label,from,to,...names]=process.argv
const api=await load(names,false)
const details=[],rows=[]
for(const name of names){
 const m=api.info[name],counts={name,n:0,gap:0,normal:0,separation:0,spurious:0,unresolved:0,retract:0,loaded:0,stable:0,lost:0,worstGap:0,worstNormal:0,boundary:0,nonfinite:0}
 for(let seed=+from;seed<=+to;seed++){
  const r=rng(seed),az=r()*Math.PI*2
  for(const theta of [0,1e-8,r()*Math.PI/2,Math.PI/2-1e-8,Math.PI/2])for(const g of [-.004,-give-.0002,-give+.0002,-.0003,0,.00003,give-1e-5,give+1e-5,.012]){
   const radius=BR+Math.cos(theta)*(R+g)
   const height=H-R+Math.sin(theta)*(R+g)
   const q=ball(radius*Math.cos(az),radius*Math.sin(az),height)
   const f=boot(),ref=sample(q.position,f),sep=m.separated(f,q.position)
   const direct=m.bootSurface?.(q.position.x,q.position.y,q.position.z)
   if(direct) {
    const gapError=Math.abs(direct.gap-ref.gap),err=mag(minus(direct.normal,ref.n))
    if(!Number.isFinite(err+gapError))counts.nonfinite++
    counts.worstGap=Math.max(counts.worstGap,gapError)
    counts.worstNormal=Math.max(counts.worstNormal,err)
    if(gapError>1e-12)counts.gap++
    if(err>1e-11)counts.normal++
   }
   counts.n++
   if((ref.gap>give)!==sep)counts.separation++
   const a=new Map(),end=[f]
   m.yieldToBall(a,end,q)
   const after=sample(q.position,end[0])
   if(g> -give&&a.size)counts.spurious++
   if(g< -give&&after.gap<-give-1e-9)counts.unresolved++
   if(g< -give&&Math.abs(after.gap+give)<1e-9)counts.boundary++
   const offset={x:.01*Math.cos(az),y:.01*Math.sin(az)}
   const neutral=boot(-offset.x,-offset.y)
   const map=new Map([[0,{...offset}]]),feet=[neutral]
   m.recover(map,feet,q,[f])
   const recovered=mag(map.get(0)??v())
   if(g<0){counts.loaded++;if(Math.abs(recovered-.01)>1e-10)counts.lost++}
   if(g>.01){counts.retract++;if(recovered<.01)counts.stable++}
   details.push({name,seed,theta,az,g,q,ref,direct,sep,after,foot:end[0],recovered})
  }
 }
 rows.push(counts);console.log(JSON.stringify(counts))
}
save(label+'-signals.json',rows);saveRaw(label+'-signals-raw',details)
