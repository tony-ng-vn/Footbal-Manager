// The same close-detail player and poses as the later ball-material reader.
// No target, renderer, contact cue, support change, joint edits or ball.
import { dependencies } from '../transfer/dependencies.mjs'
import { quantize } from './cover.mjs'
const { actor, interpolate, Vector3 }=await dependencies(async()=>({
  ...await import('../later/actor.mjs'),...await import('three'),
}))

export function sampler() {
  const model=actor(),{mesh}=model
  const count=mesh.geometry.attributes.position.count,index=mesh.geometry.index.array
  const v=new Vector3(),points=Array.from({length:count},()=>[0,0,0])
  function pose(a,b,f) {
    model.pose(interpolate(a,b,f))
    for(let i=0;i<count;i++) {
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
      const p=points[i]
      p[0]=v.x; p[1]=v.z; p[2]=v.y
    }
    return quantize(points)
  }
  return {pose,index,count}
}
