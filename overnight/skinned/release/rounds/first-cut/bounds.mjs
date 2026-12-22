// Analytic viewport checks. The sphere need not touch a sampled vertex.
import { Vector3, Ray, Sphere } from 'three'
import { RADIUS } from '../../../src/physics/types.ts'
import { vertex } from '../skinned/mesh.mjs'
import { surfaceGap } from '../skinned/audit.mjs'
import { projectionGap } from '../stance/projected-gap.mjs'

export const min = a=>Math.min(...a)
export const max = a=>Math.max(...a)
export const pixels = (v,c,w,h)=>{
  const p = v.clone().project(c)
  return [(1+p.x)*w*.5,(1-p.y)*h*.5]
}
export const edges = bars=>bars.flatMap(b=>[-1,1].flatMap(i=>[-1,1].map(j=>
  new Vector3(b.x+i*b.w*.5,.0005,b.z+j*b.d*.5))))
export function box(points,c,w,h) {
  let l=w*100, r=-l, t=l, b=r, near=Infinity, far=-Infinity
  const v = new Vector3(), f=c.projectionMatrix.elements
  for (const p of points) {
    v.copy(p).applyMatrix4(c.matrixWorldInverse)
    const d = -v.z, x=(1+v.x*f[0]/d)*w*.5, y=(1-v.y*f[5]/d)*h*.5
    l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y)
    near=Math.min(near,d); far=Math.max(far,d)
  }
  return { l,r,t,b,width:r-l,height:b-t,margin:Math.min(l,w-r,t,h-b),near,far }
}
export function sphere(v,c,w,h) {
  const p=v.clone().applyMatrix4(c.matrixWorldInverse), d=-p.z, r=RADIUS
  const f=c.projectionMatrix.elements[5]*h/2
  const span=x=>f*(Math.abs(x)*d+r*Math.sqrt(d*d+x*x-r*r))/(d*d-r*r)
  if (d<=r) return -Infinity
  return Math.min(w/2-span(p.x),h/2-span(p.y))
}
export function all(model) {
  return Array.from({length:model.mesh.geometry.attributes.position.count},(_,i)=>vertex(model.mesh,i))
}
export function occluded(model,c,points) {
  const ids=model.mesh.geometry.index.array
  const ray = new Ray(), hit = new Vector3()
  return (target,ball)=>{
    ray.origin.copy(c.position)
    ray.direction.subVectors(target,c.position).normalize()
    const limit=target.distanceTo(c.position)-1e-6
    if (ball && ray.intersectSphere(new Sphere(ball,RADIUS),hit) && hit.distanceTo(c.position)<limit) return 'ball'
    for (let i=0;i<ids.length;i+=3) {
      if (ray.intersectTriangle(points[ids[i]],points[ids[i+1]],points[ids[i+2]],false,hit) &&
        hit.distanceTo(c.position)<limit) return i/3
    }
    return null
  }
}
export function sight(model,foot,c,w,h,ball) {
  const shape=model.shapes[foot], points=all(model)
  const blocked=occluded(model,c,points)
  const q=surfaceGap(model.mesh,shape.indices,ball)
  const closest=new Vector3(...q.point)
  const onBall=closest.clone().sub(ball).setLength(RADIUS).add(ball)
  const middle=closest.clone().lerp(onBall,.5)
  return {gapMm:q.gapMm,separationPx:projectionGap(c,h,ball,shape.skin()),gapCentre:pixels(middle,c,w,h),
    blocked:q.gapMm>0?blocked(middle,ball):null,ballMargin:sphere(ball,c,w,h),boot:box(shape.skin(),c,w,h)}
}
