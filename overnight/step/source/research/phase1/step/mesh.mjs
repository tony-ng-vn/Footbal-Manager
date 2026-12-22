// Check the independent arm warning on this experiment's achieved poses.
// The external witness is used only by the observer and never by a policy.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { incident, lab, hash } from './archive.mjs'
import { simulate } from './study.mjs'
import { save } from './checks.mjs'
const load=name=>JSON.parse(readFileSync(resolve(process.env.S,'inputs/mesh',name+'.json')))
const {direct}=load('direct')
const proof=load('direct-proof')
const bracket=load('refined-proof')
const model=lab.actor.actor(), mesh=model.mesh
const {Vector3,Box3,Triangle}=lab.three
const v=new Vector3()
const world=i=>mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
const pose=(a,b,f)=>model.pose(lab.actor.interpolate(a,b,f))

// All vertices on the two clipped endpoints bound their affine interpolants.
function boxes(ids,s,a,b) {
  const boxes=a.map((p,i)=>{
    const box=new Box3()
    for (const f of [s.lo,s.hi]) {
      pose(p,b[i],f)
      for (let j=0;j<mesh.geometry.attributes.position.count;j++) box.expandByPoint(world(j))
    }
    return box
  })
  let checks=0,closest,thighPair
  const overlapping=[]
  for (let i=1;i<boxes.length;i++) for (let j=0;j<i;j++) {
    checks++
    const dx=['x','y','z'].map(t=>Math.max(0,boxes[i].min[t]-boxes[j].max[t],boxes[j].min[t]-boxes[i].max[t]))
    const mm=1000*Math.hypot(...dx)
    const pair=[ids[i],ids[j]]
    if (pair.includes('away-7') && pair.includes('home-11')) thighPair=mm
    if (!closest || mm<closest.mm) closest={mm,pair}
    if (mm===0) overlapping.push(pair)
  }
  assert.equal(checks,231)
  return {checks,closest,thighPair,overlapping,vertices:mesh.geometry.attributes.position.count}
}
function crossing(ids,s,a,b) {
  const {fraction:f}=direct
  const triangles=direct.ids.map((id,j)=>{
    const i=ids.indexOf(id)
    assert.equal(a[i].weights.Kick,0)
    assert.equal(b[i].weights.Kick,0)
    pose(a[i],b[i],f)
    const face=direct.pair[j]
    return face.indices.map((index,m)=>{
      assert.equal(mesh.geometry.index.getX(3*face.face+m),index)
      const v=world(index)
      const p=new Vector3(v.x,v.z,v.y)
      assert(p.distanceTo(new Vector3(...face.points[m]))<1e-10)
      return p
    })
  })
  const [u,w]=triangles[0].slice(1), [A,B,C]=triangles[1]
  const tri=new Triangle(A,B,C),normal=tri.getNormal(new Vector3())
  const signed=p=>p.clone().sub(A).dot(normal)
  const start=signed(u),end=signed(w)
  assert(start*end<0)
  const point=u.clone().lerp(w,start/(start-end))
  const bary=tri.getBarycoord(point,new Vector3()).toArray()
  assert(Math.min(...bary)>0)
  assert(point.distanceTo(new Vector3(...proof.witness.point))<1e-10)
  const ball=lab.sweep.travel(s.start,(f-s.lo)/120)
  const time=(s.k+f)/120
  assert.equal(time,proof.time)
  assert(time>=bracket.lower && time<=bracket.upper)
  assert(lab.sweep.norm(ball.position,direct.ball.position)<1e-10)
  return {time,ids:direct.ids,k:s.k,f,faces:direct.faces,point:point.toArray(),bary,start,end,
    distance:Math.hypot(point.x-ball.position.x,point.y-ball.position.y),vertices:hash(triangles)}
}
const {x}=await incident('focal')
let release,releaseHash
const rows=['zero','once','retry','confirm'].map(mode=>{
  let witness
  const r=simulate(x,mode,{inspectStep(s,a,b) {
    if (s.k===x.launchK) {
      if (!release) {
        release=boxes(x.ids,s,a,b)
        releaseHash=hash([a,b])
      }
      assert.equal(hash([a,b]),releaseHash)
    }
    if (s.k===direct.k) witness=crossing(x.ids,s,a,b)
  }})
  assert(witness && witness.time<r.end.time)
  return {mode,witness,cut:r.cut.time,conditionalEnd:r.end.time}
})
assert.equal(new Set(rows.map(v=>v.witness.vertices)).size,1)
console.log(release,rows[0].witness)
save('arm-crossing',{release,rows,externalFourPieceBracket:[bracket.lower,bracket.upper]})
