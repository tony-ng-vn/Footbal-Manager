// All lengths are in metres. These certificates are for straight paths of
// the posed vertices, with the same indexed triangles at both instants.
import assert from 'node:assert/strict'
import { columns } from './columns.mjs'

export const scale=2**22
const band=scale/32
const depth=15

// Round to a power-of-two grid. Expand each coordinate by a full unit
// before exclusion. At depth 15 the midpoints still fit exactly in doubles.
export function quantize(points) {
  const v=new Int32Array(3*points.length)
  for(let i=0;i<points.length;i++) for(let j=0;j<3;j++) {
    const x=points[i][j]*scale
    assert(Math.abs(x)<2**29,'Invalid or out-of-domain mesh')
    v[3*i+j]=Math.round(x)
  }
  return bounds(v)
}

export function bounds(v) {
  assert(v.length && v.length%3===0)
  let xl=Infinity,xh=-Infinity,yl=Infinity,yh=-Infinity,zl=Infinity,zh=-Infinity
  for(let i=0;i<v.length;i+=3) {
    xl=Math.min(xl,v[i]); xh=Math.max(xh,v[i])
    yl=Math.min(yl,v[i+1]); yh=Math.max(yh,v[i+1])
    zl=Math.min(zl,v[i+2]); zh=Math.max(zh,v[i+2])
  }
  const box=[xl,yl,zl,xh,yh,zh]
  assert(box.every(x=>Math.abs(x)<=2**29))
  return {v,box}
}

export function pairBox(a,b) {
  const p=a.box,q=b.box
  return [Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.min(p[2],q[2]),
    Math.max(p[3],q[3]),Math.max(p[4],q[4]),Math.max(p[5],q[5])]
}

export function gap(x,y) {
  return Math.max(x[0]-y[3],y[0]-x[3],x[1]-y[4],y[1]-x[4],x[2]-y[5],y[2]-x[5])
}

// A swept triangle is inside the convex hull of its six endpoints.
// Admit all six to every height band it might visit, even if no vertex
// actually falls in that band. Taking extremes across *all* triangles
// bounds the horizontal section of any volume they enclose as well.
function strips(index,a,b,extra) {
  const start=Math.floor((Math.min(a.box[2],b.box[2])-extra)/band)
  const end=Math.floor((Math.max(a.box[5],b.box[5])+extra)/band)
  const rows=Array.from({length:end-start+1},()=>[Infinity,Infinity,-Infinity,-Infinity])
  const u=a.v,v=b.v
  for(let n=0;n<index.length;n+=3) {
    const i=index[n]*3,j=index[n+1]*3,k=index[n+2]*3
    const zl=Math.min(u[i+2],u[j+2],u[k+2],v[i+2],v[j+2],v[k+2])
    const zh=Math.max(u[i+2],u[j+2],u[k+2],v[i+2],v[j+2],v[k+2])
    const xl=Math.min(u[i],u[j],u[k],v[i],v[j],v[k])
    const xh=Math.max(u[i],u[j],u[k],v[i],v[j],v[k])
    const yl=Math.min(u[i+1],u[j+1],u[k+1],v[i+1],v[j+1],v[k+1])
    const yh=Math.max(u[i+1],u[j+1],u[k+1],v[i+1],v[j+1],v[k+1])
    const last=Math.floor((zh+extra)/band)
    for(let h=Math.floor((zl-extra)/band);h<=last;h++) {
      const r=rows[h-start]
      r[0]=Math.min(r[0],xl); r[1]=Math.min(r[1],yl)
      r[2]=Math.max(r[2],xh); r[3]=Math.max(r[3],yh)
    }
  }
  return {start,end,rows}
}

function check(index,a,b,c,d) {
  const n=a.v.length
  assert(n===b.v.length && n===c.v.length && n===d.v.length)
  assert(index.length>0 && index.length%3===0)
  for(let i=0;i<index.length;i++)
    assert(Number.isInteger(index[i]) && index[i]>=0 && 3*index[i]<n)
}

export function cover(index,a,b,c,d,pad=0) {
  check(index,a,b,c,d)
  return exclude(index,a,b,c,d,pad)
}

// pad is an additional per-body uncertainty in each world coordinate.
// The narrowest horizontal gap inside a slab is *not* a 3D distance.
// A positive test with pad certifies a distance larger than 2*pad.
function exclude(index,a,b,c,d,pad) {
  assert(pad>=0 && pad<1)
  const extra=1+Math.ceil(pad*scale)
  const left=pairBox(a,b),right=pairBox(c,d),g=gap(left,right)
  if(g>2*extra) return {clear:true,by:'box',gapUnits:g-2}
  const p=strips(index,a,b,extra),q=strips(index,c,d,extra)
  let least=Infinity,witness
  for(let h=Math.max(p.start,q.start);h<=Math.min(p.end,q.end);h++) {
    const x=p.rows[h-p.start],y=q.rows[h-q.start]
    const value=Math.max(x[0]-y[2],y[0]-x[2],x[1]-y[3],y[1]-x[3])-2*extra
    if(value<least) {
      least=value
      witness={band:h,units:value,left:x,right:y}
    }
  }
  if(least>0) return {clear:true,by:'bands',witness}
  return columns(index,a,b,c,d,left,right,extra,scale/64)
}

function middle(a,b) {
  const v=new Float64Array(a.v.length)
  for(let i=0;i<v.length;i++) v[i]=(a.v[i]+b.v[i])*.5
  return bounds(v)
}

// Split the same affine path. No rig resampling or future controller input.
// A failure to separate is never reported as penetration.
export function firstRisk(index,a,b,c,d,pad=0,stats={}) {
  check(index,a,b,c,d)
  let visits=0
  function visit(a,b,c,d,lo,hi,level) {
    if(++visits>512) return {lo,hi,reason:'budget'}
    const proof=exclude(index,a,b,c,d,pad)
    if(proof.clear) {
      stats[proof.by]=(stats[proof.by]??0)+1
      return null
    }
    if(level===depth) return {lo,hi,reason:'unresolved',witness:proof.witness}
    const p=middle(a,b),q=middle(c,d),m=(lo+hi)*.5
    return visit(a,p,c,q,lo,m,level+1) ?? visit(p,b,q,d,m,hi,level+1)
  }
  return visit(a,b,c,d,0,1,0)
}
