import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const local = f=>import(pathToFileURL(process.env.L+'/'+f))
const { recording }=await local('recording.mjs')
const { modelForAudit,vertex,bootIndices }=await local('mesh.mjs')
const { eventStep,player,ballPath }=await local('replay.mjs')
const { cameraFor }=await local('camera.mjs')
const { motion,turf }=await local('../feet/feet.mjs')
const { data }=recording(process.env.F+'/traces.json.gz')
const model=modelForAudit(), pose=player(model,motion.Right)
const sides=['Right','Left']
const {mesh}=model
let fail=0,total=0,frames=0
const indices=sides.flatMap(s=>bootIndices(mesh,s)).filter((id,i)=>i%15===0)
for(const side of sides) {
 const run=data.sides[side], { reference }=run.cases, strike=eventStep(reference.hits[0])
 const times=[...run.frames.keys(),...Object.values(run.cases).flatMap(c=>c.hits.map(eventStep))]
 const paths=Object.values(run.cases).map(c=>ballPath(c,turf))
 const samples=times.map(step=>{
   const f=pose(run,step)
   return {step,f,ball:paths.map(p=>p(step).position),feet:indices.map(id=>vertex(mesh,id))}
 })
 for (const [w,h] of [[576,486],[600,680],[370,256],[1152,486]]) {
   let min=Infinity,worst,miss=0,plantMiss=0,feetMiss=0,contactEdge,diameter
   for(const {f,step,ball,feet} of samples) for (let i=1;i<ball.length;i++) {
     const both=[ball[0],ball[i]]
     const cam=cameraFor('boots',side,w/h,f,both)
     const project=p=>{const v=p.clone().project(cam);return {x:(1+v.x)*w/2,y:(1-v.y)*h/2}}
     const edge=(p,r=0)=>Math.min(p.x,w-p.x,p.y,h-p.y)-r
     const px=p=>.11*h/2*cam.projectionMatrix.elements[5]/-p.clone().applyMatrix4(cam.matrixWorldInverse).z
     const ballEdge=Math.min(...both.map(p=>edge(project(p),px(p))))
     const feetEdge=Math.min(...feet.map(p=>edge(project(p))))
     const d=Math.min(ballEdge,feetEdge)
     if(d<min){ min=d;worst=[i,step] }
     if(step===strike&&i===1){contactEdge=ballEdge;diameter=px(both[0])*2}
     if(feetEdge<0)feetMiss++
     if(ballEdge<0)miss++
     if(d<0&&step>=75&&step<=106)plantMiss++
     if(d<0)fail++
     frames++
   }
   console.log(side,w,h,{miss,feetMiss,plantMiss,min,worst,contactEdge,diameter})
 }
}
console.log({fail,frames})
assert.equal(fail,0,'A boot or ball is clipped')
