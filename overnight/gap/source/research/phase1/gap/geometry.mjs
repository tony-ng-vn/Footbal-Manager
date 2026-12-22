import assert from 'node:assert/strict'
import { gzipSync, gunzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { sha, inputs, measure, check, subtract, length, mm } from './inputs.mjs'
import { replay } from './replay.mjs'

export const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const times = (v,k) => v.map(x=>x*k)
export const plus = (u,v) => u.map((x,i)=>x+v[i])
export const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
export const unit = v => times(v,1/(length(v)||1))
const pitch = v => [v.x,v.z,v.y]
const wrap = a => Math.max(0,Math.min(1,a))

// Plane projection inside a triangle, otherwise the minimum over its segments.
// This is independent of Three.Triangle.closestPointToPoint used in trial 9.
export function closest(p,a,b,c) {
  const ab=subtract(b,a), ac=subtract(c,a), ap=subtract(p,a)
  const u=dot(ab,ab), v=dot(ab,ac), w=dot(ac,ac), det=u*w-v*v
  if (det>0) {
    const x=dot(ab,ap), y=dot(ac,ap)
    const s=(w*x-v*y)/det, t=(u*y-v*x)/det
    if (s>=0 && t>=0 && s+t<=1)
      return {point:plus(a,plus(times(ab,s),times(ac,t))),weights:[1-s-t,s,t]}
  }
  let best, value=Infinity
  const vertices=[a,b,c]
  for (let i=0;i<3;i++) {
    const j=(i+1)%3, line=subtract(vertices[j],vertices[i])
    const f=wrap(dot(subtract(p,vertices[i]),line)/(dot(line,line)||1))
    const point=plus(vertices[i],times(line,f))
    const d=subtract(p,point), d2=dot(d,d)
    if (d2>=value) continue
    const weights=[0,0,0]
    weights[i]=1-f
    weights[j]=f
    value=d2
    best={point,weights}
  }
  return best
}

const minByGap = (a,b) => a.gap<b.gap?a:b
function scan(faces, vertices, ball, radius) {
  const nearest={}, counts={}
  for (const {indices,id,material,side} of faces) {
    const key=material==='boots'?side:'body'
    counts[key]=(counts[key]??0)+1
    const [a,b,c]=indices.map(i=>vertices[i])
    // Skip only when one coordinate by itself exceeds our current distance.
    const best=nearest[key]
    if (best) {
      const r=best.gap+radius
      if (ball.some((x,i)=>x+r<Math.min(a[i],b[i],c[i]) || x-r>Math.max(a[i],b[i],c[i]))) continue
    }
    const {point,weights}=closest(ball,a,b,c)
    const gap=length(subtract(ball,point))-radius
    if (best && gap>=best.gap) continue
    nearest[key]={side,material,face:id,indices,weights,point,gap,triangle:[a,b,c]}
  }
  for (const key of ['Left','Right','body']) {
    assert(counts[key]>0 && Number.isFinite(nearest[key].gap))
    const n=nearest[key]
    const reconstructed=n.triangle.reduce((p,a,i)=>plus(p,times(a,n.weights[i])),[0,0,0])
    check(length(subtract(reconstructed,n.point)),0)
    n.gapMm=mm(n.gap)
    n.ballPoint=plus(ball,times(unit(subtract(n.point,ball)),radius))
    check(length(subtract(n.point,n.ballPoint)),Math.abs(n.gap))
  }
  const first=minByGap(nearest.Left,nearest.Right)
  return {counts,nearest,side:first.side,shoeGapMm:first.gapMm,nonShoeGapMm:nearest.body.gapMm}
}

function snapshot({mode,h,mesh,viewBall,THREE,slots},radius) {
  const g=mesh.geometry, {position,uv,color}=g.attributes, a=new THREE.Vector3()
  const vertices=[], types=[], labels=[], normals=[], faces=[], tones=[]
  for (let i=0;i<position.count;i++) {
    const vertex=pitch(mesh.getVertexPosition(i,a).applyMatrix4(mesh.matrixWorld))
    assert(vertex.every(Number.isFinite))
    vertices.push(vertex)
    normals.push([0,0,0])
    const slot=uv.getY(i)===.125?slots[Math.floor(uv.getX(i)*8)]:'shirt'
    types.push(slot)
    labels.push(position.getX(i)<0?'Right':'Left')
    tones.push([color.getX(i),color.getY(i),color.getZ(i)])
  }
  const ix=g.index.array
  for (let j=0;j<ix.length;j+=3) {
    const i=ix[j], b=ix[j+1], c=ix[j+2]
    const indices=[i,b,c], material=types[i]===types[b] && types[i]===types[c]?types[i]:'mixed'
    const side=labels[i]===labels[b] && labels[i]===labels[c]?labels[i]:'both'
    if (indices.some(k=>types[k]==='boots')) assert(material==='boots' && side!=='both')
    faces.push({indices,id:j/3,material,side})
    // Interchanging height and pitch Y reverses triangle winding.
    const n=cross(subtract(vertices[c],vertices[i]),subtract(vertices[b],vertices[i]))
    for (const k of indices) for (let t=0;t<3;t++) normals[k][t]+=n[t]
  }
  const sphere=p=>[p.x,p.y,p.z+radius]
  const ball=sphere(h.incident.position), shown=sphere(viewBall??h.incident.position)
  const physical=scan(faces,vertices,ball,radius)
  const visible=viewBall?scan(faces,vertices,shown,radius):physical
  const ids=new Map(), points=[], triangles=[]
  // Keep all boot and sock triangles plus the adjoining bare leg and shorts.
  // Classification uses original material tags and rest position, never proximity to the ball.
  for (const face of faces) {
    const {indices,material,side}=face
    if (!['socks','boots','shorts'].includes(material) &&
        !(material==='skin' && indices.every(i=>position.getY(i)<.65))) continue
    const local=indices.map(i=>{
      if (!ids.has(i)) {
        ids.set(i,points.length)
        points.push({p:vertices[i],n:unit(normals[i]),c:tones[i],index:i})
      }
      return ids.get(i)
    })
    triangles.push({i:local,material,side,id:face.id})
  }
  const joints=mesh.skeleton.bones.filter(b=>/(Leg|Foot|ToeBase)$/.test(b.name))
    .map(b=>[b.name,b.matrixWorld.toArray()])
  const digest=sha(JSON.stringify({joints,vertices,indices:Array.from(ix)}))
  const shoe=physical.nearest[physical.side]
  assert(triangles.some(t=>t.id===shoe.face && t.material==='boots'))
  const report={mode,player:h.event.player,time:h.event.time,position:pitch(mesh.position),
    physical,shown,visibleShoeMm:visible.shoeGapMm,visibleBodyMm:visible.nonShoeGapMm,
    appliedPoseSha256:digest,vertices:vertices.length,triangles:faces.length,
    retained:triangles.length,lowerLegMatrices:Object.fromEntries(joints)}
  return {report,points,triangles}
}

function captureBall(ball,THREE) {
  const {position,uv}=ball.geometry.attributes, indices=ball.geometry.index.array
  const v=new THREE.Vector3(), points=[], triangles=[]
  const {data,width,height}=ball.material.map.image
  for (let i=0;i<position.count;i++) {
    const p=pitch(v.fromBufferAttribute(position,i).applyQuaternion(ball.quaternion))
    points.push({p,n:unit(p),uv:[uv.getX(i),uv.getY(i)]})
  }
  for (let j=0;j<indices.length;j+=3)
    triangles.push({i:Array.from(indices.slice(j,j+3)),material:'ball'})
  return {points,triangles,width,height,rgba:Buffer.from(data).toString('base64')}
}

export async function collect(includeSecond=false) {
  const data=inputs(), incident=await measure(data)
  const states={}, second={}
  const control=8.520131916088214
  const {rows,reference,ball,THREE}=await replay(data,ctx=>{
    if (ctx.mode==='noAdapter') return
    const at=ctx.h.event.time
    if (at!==incident.time && (!includeSecond || at!==control)) return
    const output=at===incident.time?states:second
    assert(!output[ctx.mode])
    output[ctx.mode]=snapshot(ctx,incident.ballRadius)
  })
  function verifyStates(output,time) {
    const r=rows.find(v=>v.time===time)
    for (const mode of ['stock','gait','noEvents']) {
      const expected=mode==='gait'?r.unassisted.skin:r[mode]
      const {physical,visibleShoeMm,player}=output[mode].report
      assert.equal(player,r.player)
      assert.equal(physical.side,expected.nearest.side)
      for (const shoe of expected.shoes) check(physical.nearest[shoe.side].gap,shoe.physical)
      check(visibleShoeMm,mm(expected.nearest.visible),.000001)
    }
    assert.deepEqual(output.stock.report.position,output.noEvents.report.position)
    assert.deepEqual(output.stock.report.shown,output.noEvents.report.shown)
  }
  verifyStates(states,incident.time)
  if (includeSecond) verifyStates(second,control)
  const reports=table=>Object.fromEntries(Object.entries(table).map(([k,v])=>[k,v.report]))
  const cases={original:reports(states)}
  if (includeSecond) cases.control=reports(second)
  return {measurement:{incident,reference,cases},states,ball:captureBall(ball,THREE)}
}

export function saveRaw(path,data) {
  writeFileSync(path,gzipSync(JSON.stringify(data),{level:2}),{flag:'wx'})
}
export const readRaw=path=>JSON.parse(gunzipSync(readFileSync(path)))
if (import.meta.main) {
  const d=await collect(process.argv.includes('--second'))
  if (process.argv[2] && !process.argv[2].startsWith('--')) saveRaw(process.argv[2],d)
  for (const [name,poses] of Object.entries(d.measurement.cases)) for (const [mode,r] of Object.entries(poses)) {
    const {physical:p}=r
    const shoe=p.nearest[p.side]
    console.log(JSON.stringify({name,mode,player:r.player,vertices:r.vertices,faces:r.triangles,
      kept:r.retained,counts:p.counts,nearest:p.side,shoe:p.shoeGapMm,body:p.nonShoeGapMm,
      bodyMaterial:p.nearest.body.material,point:shoe.point,face:shoe.face,indices:shoe.indices,
      shown:r.visibleShoeMm,pose:r.appliedPoseSha256}))
  }
}
