import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const {O,F,L}=process.env
const here=pathToFileURL(join(process.cwd(),'package.json')).href
registerHooks({resolve(name,context,next) {
  return next(name,name==='three' ? {...context,parentURL:here} : context)
}})
const local=f=>import(pathToFileURL(join(L,f)))
const { recording }=await local('recording.mjs')
const { frameAt,ballPath }=await local('replay.mjs')
const { cameraFor }=await local('camera.mjs')
const { motion,turf }=await local('../feet/feet.mjs')
const {data}=recording(join(F,'traces.json.gz'))
const {movie}=JSON.parse(readFileSync(join(O,'browser1.json')))
const {cameraFor:old}=await import('./pre-fix-camera.mjs')
let identical=0
for (const {side,delivery,camera,start,rate,frames} of movie.plan) {
 const run=data.sides[side]
 const paths=['reference',delivery].map(name=>ballPath(run.cases[name],turf))
 for (let i=0;i<frames;i++) {
   const step=start+i*rate/(movie.fps*data.dt)
   const frame=frameAt(run.frames,step,motion.Right.tracks.Idle.duration)
   const args=[camera,side,600/680,frame,paths.map(p=>p(step).position)]
   const a=old(...args),b=cameraFor(...args)
   assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements)
   assert.deepEqual(a.projectionMatrix.elements,b.projectionMatrix.elements)
   identical++
 }
}
assert.equal(identical,movie.frames)
console.log(JSON.stringify({identicalCameraAndProjectionMatrices:identical,changedFrames:0}))
