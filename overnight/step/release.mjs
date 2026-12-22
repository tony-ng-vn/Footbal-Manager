// The one overlapping pair of complete release boxes is not a collision.
// Check swept face boxes for those two players only, on the same affine
// endpoint model. Stop directly at the release interval.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const load=n=>import(pathToFileURL(resolve(process.env.L,n+'.mjs')))
const {lab,incident}=await load('archive')
const {save}=await load('checks')
const {release}=JSON.parse(readFileSync(resolve(process.env.S,'results/arm-crossing.json')))
assert.equal(release.overlapping.length,1)
const {x}=await incident('focal')
const {Vector3,Box3}=lab.three
const actor=lab.actor.actor(), mesh=actor.mesh
const vertices=mesh.geometry.attributes.position.count
const index=mesh.geometry.index
const pad=1e-8
function sweep(a,b,s) {
  const all=new Box3()
  const path=[s.lo,s.hi].map(f=>{
    actor.pose(lab.actor.interpolate(a,b,f))
    return Array.from({length:vertices},(_,j)=>{
      const p=mesh.getVertexPosition(j,new Vector3()).applyMatrix4(mesh.matrixWorld)
      all.expandByPoint(p)
      return p
    })
  })
  function candidates(common) {
    const faces=[]
    for (let i=0;i<index.count;i+=3) {
      const box=new Box3()
      for (const end of path) for (let j=0;j<3;j++) box.expandByPoint(end[index.getX(i+j)])
      box.expandByScalar(pad)
      if (box.intersectsBox(common)) faces.push({i:i/3,box})
    }
    return faces
  }
  return {box:all.expandByScalar(pad),candidates}
}
let report
lab.window.command(x,{
  read(s,a,b) {
    assert.equal(s.k,x.launchK)
    const pair=release.overlapping[0]
    const [p,q]=pair.map(id=>{
      const i=x.ids.indexOf(id)
      return sweep(a[i],b[i],s)
    })
    const common=p.box.clone().intersect(q.box)
    assert(!common.isEmpty())
    const A=p.candidates(common),B=q.candidates(common)
    const unresolved=[]
    for (const u of A) for (const v of B) {
      if (u.box.intersectsBox(v.box)) unresolved.push([u.i,v.i])
    }
    report={pair,from:(s.k+s.lo)/120,to:(s.k+s.hi)/120,model:'linear vertex interpolation between clipped poses',
      padMetres:pad,facesPerPlayer:index.count/3,vertices,candidates:[A.length,B.length],products:A.length*B.length,
      unresolved:unresolved.length,examples:unresolved.slice(0,5),clearPairs:release.checks-Number(unresolved.length>0)}
    return true
  },
  result:()=>report,
})
console.log(report)
save('release-pair',report)
