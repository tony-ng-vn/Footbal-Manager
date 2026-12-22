import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const local = f=>import(pathToFileURL(process.env.L+'/'+f))
const { recording }=await local('recording.mjs')
const { modelForAudit,marker,vertex,bootIndices }=await local('mesh.mjs')
const { eventStep, player,ballPath }=await local('replay.mjs')
const { cameraFor }=await local('camera.mjs')
const { motion,turf }=await local('../feet/feet.mjs')
const { cuts }=await local('film.mjs')
const { data }=recording(process.env.F+'/traces.json.gz')
const model=modelForAudit(), pose=player(model,motion.Right)
const w=600,h=680
let misses=0,total=0
for (const cut of cuts(data)) {
 const {side,delivery,rate,start,camera}=cut
 const run=data.sides[side],a=run.cases.reference,b=run.cases[delivery]
 const paths=[a,b].map(c=>ballPath(c,turf))
 const project=(cam,p)=>{const v=p.clone().project(cam);return {x:(v.x+1)*w/2,y:(1-v.y)*h/2}}
 const edge=(p,r=0)=>Math.min(p.x,w-p.x,p.y,h-p.y)-r
 let peak=0,visible=0,lowest=Infinity,top=Infinity,minFeet=Infinity,maxDelta=0,prior=null
 let labels=0,contact
 for (let i=0;i<cut.frames;i++) {
   const step=start+i*6*rate, f=pose(run,step)
   const balls=paths.map(p=>p(step).position)
   const cam=cameraFor(camera,side,w/h,f,balls)
   const head=marker(model,'Right','toe').set(0,.20,0).applyMatrix4(model.joints.Head.matrixWorld)
   const u=project(cam,head)
   const feet=['Right','Left'].map(s=>project(cam,marker(model,s,'toe')))
   const height=Math.max(...feet.map(p=>p.y))-u.y
   if (height>peak) peak=height
   let ok=edge(u)>=0 && feet.every(p=>edge(p)>0)
   for (const p of balls) {
      const r=.11*h/2*cam.projectionMatrix.elements[5]/-p.clone().applyMatrix4(cam.matrixWorldInverse).z
      const q=project(cam,p)
      const d=edge(q,r)
      if (d<1) ok=false
      lowest=Math.min(lowest,d)
      if(q.x<260+r && q.y<95+r)labels++
   }
   if (!ok) misses++
   else visible++
   top=Math.min(top,u.y)
   if(u.x<260&&u.y<95)labels++
   if (Math.abs(step-eventStep(a.hits[0]))<1e-5) contact={i,height,head:u,feet}
   if(prior)maxDelta=Math.max(maxDelta,Math.abs(height-prior))
   prior=height
 }
 total+=cut.frames
 console.log(JSON.stringify({...cut,visible,peak,lowest,top,maxDelta,labels,contact}))
 assert.ok(start<24&&start+(cut.frames-1)*6*rate>120)
}
console.log({total,seconds:total/20,misses})
assert.equal(misses,0)
