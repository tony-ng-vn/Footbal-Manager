// The same close-detail poses as the later ball reader. The ball, a
// contact cue and future decisions are never arguments to a player's rig.
import assert from 'node:assert/strict'
import { dependencies } from '../transfer/dependencies.mjs'
import { bounds, scale } from './cover.mjs'
const { actor, interpolate, Vector3, Matrix4 }=await dependencies(async()=>({
  ...await import('../later/actor.mjs'),...await import('three'),
}))

export function sampler({native=false,verify=false}={}) {
  const model=actor(),{mesh}=model
  const {geometry,skeleton,bindMatrix,bindMatrixInverse,matrixWorld}=mesh
  const {position,skinWeight,skinIndex}=geometry.attributes
  const count=position.count,index=geometry.index.array
  const v=new Vector3(),ref=new Vector3()
  const x=position.array,w=skinWeight.array,bone=skinIndex.array
  const matrices=skeleton.bones.map(()=>new Matrix4())
  assert(bindMatrix.equals(new Matrix4()) && !geometry.morphAttributes.position)
  assert(position.itemSize===3 && skinWeight.itemSize===4 && skinIndex.itemSize===4)
  assert(!position.normalized && !skinWeight.normalized && !skinIndex.normalized)
  for(let j=0;j<w.length;j+=4) {
    assert(w[j]>=0 && w[j+1]>=0 && w[j+2]===0 && w[j+3]===0)
    assert(Math.abs(w[j]+w[j+1]-1)<1e-6)
  }
  const stats={poses:0,checked:0,maxDifference:0}
  function pose(a,b,f) {
    const p=interpolate(a,b,f)
    model.pose(p)
    stats.poses++
    const out=new Int32Array(3*count)
    // Same operations as SkinnedMesh.getVertexPosition, reusing each
    // bone matrix across its vertices. Test against the native API.
    if(!native) for(let i=0;i<matrices.length;i++)
      matrices[i].multiplyMatrices(skeleton.bones[i].matrixWorld,skeleton.boneInverses[i])
    for(let i=0,k=0,j=0;i<count;i++,k+=3,j+=4) {
      if(native) mesh.getVertexPosition(i,v).applyMatrix4(matrixWorld)
      else {
        const a=x[k],b=x[k+1],c=x[k+2]
        const m=matrices[bone[j]].elements,t=w[j]
        v.set((m[0]*a+m[4]*b+m[8]*c+m[12])*t,
          (m[1]*a+m[5]*b+m[9]*c+m[13])*t,
          (m[2]*a+m[6]*b+m[10]*c+m[14])*t)
        const s=w[j+1]
        if(s) {
          const n=matrices[bone[j+1]].elements
          v.x+=(n[0]*a+n[4]*b+n[8]*c+n[12])*s
          v.y+=(n[1]*a+n[5]*b+n[9]*c+n[13])*s
          v.z+=(n[2]*a+n[6]*b+n[10]*c+n[14])*s
        }
        v.applyMatrix4(bindMatrixInverse).applyMatrix4(matrixWorld)
      }
      if(verify) {
        mesh.getVertexPosition(i,ref).applyMatrix4(matrixWorld)
        stats.checked++
        stats.maxDifference=Math.max(stats.maxDifference,v.distanceTo(ref))
        assert(v.equals(ref),'Review the skinned vertex transform')
      }
      if(!(Math.abs(v.x)<128 && Math.abs(v.y)<128 && Math.abs(v.z)<128))
        throw Error('Invalid or out-of-domain world vertex')
      out[k]=Math.round(v.x*scale)
      out[k+1]=Math.round(v.z*scale)
      out[k+2]=Math.round(v.y*scale)
    }
    return {...bounds(out),x:p.x,y:p.y}
  }
  return {pose,index,count,stats}
}
