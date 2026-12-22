import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const local = f=>import(pathToFileURL(process.env.L+'/'+f))
const { recording }=await local('recording.mjs')
const { modelForAudit, marker, vertex,bootIndices }=await local('mesh.mjs')
const { eventStep,player,ballPath }=await local('replay.mjs')
const { cameraFor }=await local('camera.mjs')
const { motion,turf }=await local('../feet/feet.mjs')
const { data }=recording(process.env.F+'/traces.json.gz')
const model=modelForAudit(), pose=player(model,motion.Right)
const sides=['Right','Left']
const {mesh}=model
const indices=sides.map(side=>bootIndices(mesh,side))
let losses=0
for(const [w,h] of [[576,486],[598,658],[1152,486],[354,285]]) for (const side of sides) {
 const run=data.sides[side], { reference:a,wide:b }=run.cases
 const paths=[a,b].map(c=>ballPath(c,turf))
 const failures={ head:0,foot:0,strike:0,wide:0 }
 const samples=[]
 for(const step of [ ...run.frames.keys(),eventStep(a.hits[0]) ]) {
   const f=pose(run,step)
   const balls=paths.map(p=>p(step).position)
   const cam=cameraFor('quarter',side,w/h,f,balls)
   const project=p=>{
     const v=p.clone().project(cam)
     return {x:(1+v.x)*w/2,y:(1-v.y)*h/2}
   }
   const edge=(p,r=0)=>Math.min(p.x,w-p.x,p.y,h-p.y)-r
   const head=marker(model,'Right','toe').set(0,.202,0).applyMatrix4(model.joints.Head.matrixWorld)
   const feet=indices.flatMap(ids=>ids.filter((_,i)=>i%26===0).map(id=>project(vertex(mesh,id))))
   if(edge(project(head))<1) failures.head++
   if(feet.some(p=>edge(p)<1)) failures.foot++
   const radii=balls.map(p=>.11*h/2*cam.projectionMatrix.elements[5]/-p.clone().applyMatrix4(cam.matrixWorldInverse).z)
   const projected=balls.map(project)
   for(const [i,key] of ['strike','wide'].entries()) if(edge(projected[i],radii[i])<1) failures[key]++
   if(!Number.isInteger(step)) {
     const toes=sides.map(s=>project(marker(model,s,'toe')))
     const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
     samples.push({ heightPx:Math.round(Math.max(...feet.map(p=>p.y))-project(head).y),toeSeparationPx:Math.round(dist(...toes)),
       ballSeparationPx:Math.round(dist(...projected)),diameterPx:Math.round(2*radii[0]),wideEdge:Math.round(edge(projected[1],radii[1])) })
   }
 }
 console.log(w,h,side,...Object.values(failures),JSON.stringify(samples[0]))
 losses+=Object.values(failures).reduce((a,b)=>a+b)
}
assert.equal(losses,0,'Framing omits part of the paired run')
