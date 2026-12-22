// Additional observational challenge. Do not import this in a scored run.
import { readFileSync,writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve,join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
const { E,R } = process.env
const use = rel=>import(pathToFileURL(resolve(R,rel)))
const { actor } = await use('actor.mjs')
const { A,B } = await use('design.mjs')
const { limbScreen } = await use('limbs.mjs')
const { scenario,capture } = await use('export.mjs')
const { references } = await use('references.mjs')
const { fingerprint } = await use('checks.mjs')
const { slots } = await use('../../../src/body/surface.ts')
const { chord,lerp } = await use('geometry.mjs')
const screen = limbScreen(), model = actor(), mesh = model.mesh
const { uv,position,skinWeight,skinIndex } = mesh.geometry.attributes
const sides = ['Left','Right'], shape = [[],[]], bound = [0,0]
const v = new Vector3(), w = new Vector3()
for (let i=0;i<position.count;i++) {
  if (uv.getY(i)!==.125 || uv.getX(i)!==(slots.indexOf('boots')+.5)/8) continue
  const s = +(position.getX(i)<0)
  shape[s].push(i)
  v.fromBufferAttribute(position,i).applyMatrix4(mesh.bindMatrix)
  let span=0, total=0
  for (let j=0;j<4;j++) {
    const weight=skinWeight.getComponent(i,j)
    if (!weight) continue
    const q=skinIndex.getComponent(i,j)
    assert.ok(weight>0 && ['Foot','ToeBase'].some(b=>mesh.skeleton.bones[q].name.endsWith(sides[s]+b)))
    span+=weight*w.copy(v).applyMatrix4(mesh.skeleton.boneInverses[q]).length()
    total+=weight
  }
  assert.ok(Math.abs(total-1)<1e-6)
  bound[s]=Math.max(bound[s],span)
}
assert.ok(shape[0].length===shape[1].length && shape[0].length>500)
const centre = p=>({ ...p,z:p.z+.11 })
const xyz = p=>v.set(p.x,p.z,p.y)
function pose(p,k) {
  model.pose(p.poses[k],p.config.side)
  return sides.map((side,i)=>{
    for(const suffix of ['Foot','ToeBase']) {
      const m=model.joints[side+suffix].matrixWorld
      // Confirm the actual transform is rigid before taking a bind radius.
      const axes=[0,1,2].map(n=>new Vector3().setFromMatrixColumn(m,n))
      for(const [a,x] of axes.entries())for(const [b,y] of axes.entries())
        assert.ok(Math.abs(x.dot(y)-Number(a===b))<1e-5)
    }
    const a=model.point(side+'Foot'), b=model.point(side+'ToeBase')
    const point=lerp(a,b,.5)
    const radius=bound[i]+.5*xyz(a).distanceTo(w.set(b.x,b.z,b.y))+.00005
    return { point,radius }
  })
}
function actual(p,k,i,original) {
  model.pose(p.poses[k],p.config.side)
  const c=xyz(original.point)
  let high=0
  for(const index of shape[i])
    high=Math.max(high,mesh.getVertexPosition(index,w).applyMatrix4(mesh.matrixWorld).distanceTo(c))
  assert.ok(high<=original.radius)
  return high+1e-8
}
function opponent(r) {
  const p=r.people[B]
  const bounds=p.poses.map((_,k)=>pose(p,k))
  let worst={ mm:Infinity },refined=0,tested=0
  for (const [k,row] of r.checks.entries()) for (const [n,span] of row.entries()) {
    const h=r.hits.find(e=>e.k===k)
    const a=centre((n?h.outgoing:r.balls[k]).position)
    const b=centre((!n && h?h.incident:r.balls[k+1]).position)
    for (const i of [0,1]) {
      const l=bounds[k][i],u=bounds[k+1][i]
      const start=lerp(l.point,u.point,span.from),end=lerp(l.point,u.point,span.to)
      let radius=Math.max(l.radius,u.radius)
      const d=chord(a,b,start,end,0)
      let gap=d.min-.11-radius
      tested++
      if (gap<=0) {
        radius=Math.max(actual(p,k,i,l),actual(p,k+1,i,u))
        gap=d.min-.11-radius
        refined++
      }
      if (gap*1000<worst.mm) worst={ k,fraction:span.from+(span.to-span.from)*d.at,side:sides[i],
        mm:1000*gap,radius,vertexRadius0:actual(p,k,i,l),vertexRadius1:actual(p,k+1,i,u) }
    }
  }
  return { worst,refined,tested }
}
const result=[]
for(const group of ['validation','broad']) {
  const rows=gunzipSync(readFileSync(join(E,'frozen',group+'.jsonl.gz'))).toString().trim().split('\n').map(s=>JSON.parse(s))
  for (const row of rows) for (const arm of ['active','fixed']) {
    const v=row[arm]
    if (!v.clearance) continue
    const r=scenario(String(row.key),row.side,arm,screen)
    assert.equal(fingerprint(r),v.hash)
    const clip=capture('additional check',r,screen)
    assert.ok(clip.measure.clean)
    assert.equal(JSON.stringify(clip.measure.events),JSON.stringify(v.events))
    assert.equal(r.hits[0].player,A)
    const h=r.hits[0]
    const ref=references(clip,[h.time])[0].players.find(p=>p.id===A).boots.find(b=>b.side===h.side)
    result.push({ group,key:row.key,side:row.side,arm,time:h.time,proxyMm:h.gap*1000,
      skinMm:ref.skinMm,refMarkerMm:ref[h.part].differenceMm,opponentProxyMm:v.B.minMm,...opponent(r) })
  }
}
assert.equal(result.length,44)
const range=a=>[Math.min(...a),Math.max(...a)]
const head={ vertices:shape.map(q=>q.length),bound,successes:result.length,
  tested:result.reduce((a,v)=>a+v.tested,0),refined:result.reduce((a,v)=>a+v.refined,0),
  unresolved:result.filter(r=>r.worst.mm<=0).length,opponentBoundMm:range(result.map(r=>r.worst.mm)),
  skinMm:range(result.map(r=>r.skinMm)),skinWithin2:result.filter(r=>Math.abs(r.skinMm)<=2).length,
  above:result.filter(r=>r.skinMm>2).length,below:result.filter(r=>r.skinMm< -2).length,
  proxyRangeMm:range(result.map(r=>r.proxyMm)),refMarkerMm:range(result.map(r=>r.refMarkerMm)) }
console.log(JSON.stringify(head))
writeFileSync(join(E,'skin-audit.json'),JSON.stringify({ head,result },null,2)+'\n')
