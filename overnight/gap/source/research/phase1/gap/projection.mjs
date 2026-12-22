// Orthographic. The unassisted shoe normal lies in the image plane.
import assert from 'node:assert/strict'
import { check, subtract, length, mm } from './inputs.mjs'
import { unit, times, plus, dot, cross, readRaw } from './geometry.mjs'

export const W=440, H=350
export function camera(measurement, elevation=39) {
  const {incident:m,cases:{original:r}}=measurement
  const g=r.gait.physical, shoe=g.nearest[g.side]
  const toBall=subtract(m.ball,shoe.point)
  const x=unit(toBall)
  const normal=unit([-x[1],x[0],0])
  const above=cross(x,normal)
  const angle=elevation*Math.PI/180
  const depth=plus(times(normal,Math.cos(angle)),times(above,Math.sin(angle)))
  const y=cross(x,depth)
  const scale=400, origin=[360,257]
  const project=p=>{
    const v=subtract(p,m.ball)
    return [origin[0]+dot(v,x)*scale, origin[1]-dot(v,y)*scale, dot(v,depth)]
  }
  const unproject=([u,v,w])=>plus(m.ball,plus(times(depth,w),
    plus(times(x,(u-origin[0])/scale),times(y,(origin[1]-v)/scale))))
  return {x,y,depth,scale,origin,project,unproject}
}
export function audit(d,cam) {
  const {measurement:{incident:m},states}=d
  const {x,y,depth,scale,project,unproject}=cam
  for (const v of [x,y,depth]) {
    check(length(v),1)
    for (const w of [x,y,depth]) if (v!==w) check(dot(v,w),0)
  }
  const xy=p=>project(p).slice(0,2)
  const lengthPx=(a,b)=>length(subtract(xy(a),xy(b)))
  const bound=p=>[0,1].map(i=>[Math.min(...p.map(q=>q[i])),Math.max(...p.map(q=>q[i]))])
  const result={basis:[x,y,depth],scale,canvas:[W,H],pxPer100mm:scale*.1,
    ball:xy(m.ball),diameter:lengthPx(plus(m.ball,times(x,m.ballRadius)),plus(m.ball,times(x,-m.ballRadius))),
    proxy:xy([...m.proxyXY,0]),marker:xy(m.markers[0].point),states:{}}
  check(result.diameter,2*m.ballRadius*scale)
  let maxError=0
  for (const [mode,{report:r,points,triangles}] of Object.entries(states)) {
    const s=r.physical.nearest[r.physical.side]
    const bounds={}
    for (const side of ['Left','Right']) {
      const bootIds=new Set(triangles.filter(q=>q.material==='boots' && q.side===side).flatMap(q=>q.i))
      bounds[side]=bound([...bootIds].map(i=>xy(points[i].p)))
    }
    for (const p of [r.shown,m.ball,[...m.proxyXY,0],...points.map(v=>v.p)])
      maxError=Math.max(maxError,length(subtract(unproject(project(p)),p)))
    const projectedMm=lengthPx(s.point,s.ballPoint)/scale*1000
    const heightPixels=lengthPx(m.ball,r.shown)
    const predictedPixels=Math.abs(m.ball[2]-r.shown[2])*scale*Math.hypot(x[2],y[2])
    check(heightPixels,predictedPixels)
    if (mode==='gait') check(projectedMm,1000*s.gap,1e-6)
    result.states[mode]={bounds,nearestSide:s.side,shoe:xy(s.point),ballEdge:xy(s.ballPoint),
      actualGapMm:mm(s.gap),projectedMm,visualOffsetPx:heightPixels,displayBall:xy(r.shown)}
  }
  result.worstInverseErrorPx=maxError*scale
  assert(result.worstInverseErrorPx<.1)
  return result
}
if (import.meta.main) {
  const data=readRaw(process.argv[2])
  console.log(JSON.stringify(certify(data),null,2))
}

export function certify(d,cam=camera(d.measurement)) {
  const result=audit(d,cam)
  const {incident:m}=d.measurement
  const up=cam.project(plus(m.ball,[0,0,.1]))
  assert(up[1]<result.ball[1],'Positive physical height must move up on screen')
  for (const pose of Object.values(result.states)) {
    for (const [xs,ys] of Object.values(pose.bounds)) {
      assert(xs[0]>=10 && xs[1]<=W-10 && ys[0]>=10 && ys[1]<=H-10,'A shoe is clipped')
    }
    assert(pose.visualOffsetPx<.1)
  }
  check(result.states.gait.projectedMm,result.states.gait.actualGapMm,1e-6)
  check(result.states.gait.shoe[1],result.states.gait.ballEdge[1])
  check(result.diameter/result.pxPer100mm,2.2)
  return result
}
