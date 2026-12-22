import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const get = name=>import(pathToFileURL(process.cwd()+'/research/phase1/duel/'+name))
const {selection}=await get('archive.mjs')
const {cuts}=await get('film.mjs')
const {track}=await get('camera.mjs')
const {auditCast}=await get('surface.mjs')
const {seek}=await get('../encounter/seek.mjs')
const {Vector3}=await import(pathToFileURL(process.cwd()+'/node_modules/three/build/three.module.js'))
const rig=auditCast(),data=selection(process.env.E),c=data.clips
const w=576,h=490,rows=[c.active,c.stride],move=track(rows,'match',w/h)
const contact=c.active.hits[0].time
let total=0, exact=0, min=Infinity,max=0
for (const shot of cuts(data)){
 let last,peak=0,worst=0,minBall=Infinity,near=Infinity,minHead=Infinity
 for(let i=0;i<shot.frames;i++){
  const t=shot.start+i*50*shot.rate/1000
  const views=rows.map(c=>seek(c,t)), cam=move(views)
  const at=v=>{const p=v.clone().project(cam); return [(1+p.x)*w/2,(1-p.y)*h/2]}
  function margin(v,r=0) {const [x,y]=at(v);return Math.min(x,w-x,y,h-y)-r}
  const dims=[]
  for (const [j,f] of views.entries()){
   const b=new Vector3(...f.centre)
   const r=.11*h*.5*cam.projectionMatrix.elements[5]/-b.clone().applyMatrix4(cam.matrixWorldInverse).z
   minBall=Math.min(minBall,margin(b,r))
   rig.place(rows[j].players,f.poses)
   const heads=[]
   for (const actor of rig.actors.values()) {
    const a=new Vector3(0,.20,0).applyMatrix4(actor.joints.Head.matrixWorld)
    const feet=['Right','Left'].map(s=>new Vector3(0,-.04,.026).applyMatrix4(actor.joints[s+'ToeBase'].matrixWorld))
    const top=at(a)
    const size=Math.max(...feet.map(v=>at(v)[1]))-top[1]
    dims.push(size)
    heads.push(top[0])
    near=Math.min(near,margin(a),...feet.map(v=>margin(v)))
    peak=Math.max(peak,size)
   }
   if(t>.63 && t<.86) minHead=Math.min(minHead,Math.abs(heads[0]-heads[1]))
  }
  if(last) worst=Math.max(worst,...last.map((x,k)=>Math.abs(x-dims[k])))
  last=dims
  if(t===contact){exact++;console.log('intercept',total,t,dims)}
  total++
 }
 min=Math.min(min,near,minBall)
 max=Math.max(max,worst)
 console.log({shot,peak,worst,minBall,near,minHead})
}
console.log({exact,total,min,max})
assert.ok(exact && min>0 && total===280)
