// Static orthographic figures. No DOM, browser, WebGL context or GPU.
// Project original triangles with a depth buffer and retain their atlas tints.
import assert from 'node:assert/strict'
import { deflateSync, crc32 } from 'node:zlib'
import { W,H,camera } from './projection.mjs'
import { plus,times,dot,unit } from './geometry.mjs'

function png(w,h,rows) {
  function integer(n) {
    const buf=Buffer.alloc(4)
    buf.writeUInt32BE(n)
    return buf
  }
  function chunk(type,body) {
    const data=Buffer.concat([Buffer.from(type),body])
    return Buffer.concat([integer(body.length),data,integer(crc32(data))])
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([integer(w),integer(h),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(rows,{level:7})),chunk('IEND',Buffer.alloc(0))])
}

// A translucent contact shadow is projected from the actual sole, leg and ball.
function smoothShadow(a,w,h,r) {
  const b=new Float32Array(a.length)
  const size=1/(1+2*r)
  for (let pass=0;pass<3;pass++) {
    for (let y=0;y<h;y++) {
      const base=y*w
      let sum=0
      for (let x=-r;x<w;x++) {
        if (x+r<w) sum+=a[base+x+r]
        if (x>r) sum-=a[base+x-r-1]
        if (x>=0) b[base+x]=sum*size
      }
    }
    for (let x=0;x<w;x++) {
      let sum=0
      for (let y=-r;y<h;y++) {
        if (y+r<h) sum+=b[(y+r)*w+x]
        if (y>r) sum-=b[(y-r-1)*w+x]
        if (y>=0) a[y*w+x]=sum*size
      }
    }
  }
}

// Barycentric XY scan conversion, with linear depth in the common view basis.
function fill(a,b,c,width,height,visit) {
  const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])))
  const maxX=Math.min(width-1,Math.floor(Math.max(a[0],b[0],c[0])))
  const minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])))
  const maxY=Math.min(height-1,Math.floor(Math.max(a[1],b[1],c[1])))
  if (minX>maxX || minY>maxY) return
  const ux=b[0]-a[0], uy=b[1]-a[1], vx=c[0]-a[0], vy=c[1]-a[1]
  const det=ux*vy-uy*vx
  if (Math.abs(det)<1e-10) return
  const inv=1/det
  for (let y=minY;y<=maxY;y++) {
    const dy=y+.5-a[1]
    for (let x=minX;x<=maxX;x++) {
      const dx=x+.5-a[0], s=(dx*vy-dy*vx)*inv, t=(dy*ux-dx*uy)*inv
      if (s<0 || t<0 || s+t>1) continue
      visit(y*width+x,1-s-t,s,t)
    }
  }
}
const rgb={
  socks:[212,19,45],boots:[183,197,219],skin:[100,58,43],shorts:[195,24,49]
}
const linear=Object.fromEntries(Object.entries(rgb).map(([k,v])=>[k,v.map(q=>(q/255)**2.2)]))
const lightTable=Uint8Array.from({length:4097},(_,i)=>Math.round(255*(i/4096)**(1/2.2)))
const encode=n=>lightTable[Math.max(0,Math.min(4096,Math.round(4096*n)))]
const textureTable=Float32Array.from({length:256},(_,i)=>(i/255)**2.2)

export function draw(d,mode,zoom=2) {
  const current=d.states[mode], cam=camera(d.measurement)
  const supersample=2, factor=zoom*supersample, w=W*factor, h=H*factor
  const tex=d.ball, data=Buffer.from(tex.rgba,'base64')
  const z=new Float32Array(w*h).fill(-Infinity)
  const pixels=new Uint8ClampedArray(w*h*4)
  const outW=w/supersample, outH=h/supersample
  const shadow=new Float32Array(outW*outH)
  const sun=unit(plus(plus(times(cam.x,-.63),times(cam.depth,.42)),[0,0,.92]))
  const half=unit(plus(sun,cam.depth))
  const projected=(p,f)=>{
    const [x,y,z]=cam.project(p)
    return [x*f,y*f,z]
  }
  const counts={Left:0,Right:0,ball:0,socks:0}
  for (const obj of [current,tex]) {
    const isBall=obj===tex
    const points=obj.points.map(pt=>{
      const p=isBall?plus(pt.p,current.report.shown):pt.p
      const floor=projected([p[0]-.37*p[2]*sun[0]/sun[2],p[1]-.37*p[2]*sun[1]/sun[2],0],zoom)
      return {...pt,p,screen:projected(p,factor),floor}
    })
    for (const {i,material,side} of obj.triangles) {
      const a=points[i[0]], b=points[i[1]], c=points[i[2]]
      const mat=linear[material]
      if (isBall || material==='boots' || material==='socks') {
        fill(a.floor,b.floor,c.floor,outW,outH,(offset,u,v,t)=>{
          const height=u*a.p[2]+v*b.p[2]+t*c.p[2]
          const power=Math.max(0,1-height*3.5)
          shadow[offset]=Math.max(shadow[offset],.30*power**3+.09*power)
        })
      }
      const statsKey=isBall?'ball':material==='boots'?side:material
      fill(a.screen,b.screen,c.screen,w,h,(offset,u,v,t)=>{
        const depth=u*a.screen[2]+v*b.screen[2]+t*c.screen[2]
        if (depth<=z[offset]) return
        z[offset]=depth
        if (statsKey in counts) counts[statsKey]++
        let nx=u*a.n[0]+v*b.n[0]+t*c.n[0]
        let ny=u*a.n[1]+v*b.n[1]+t*c.n[1]
        let nz=u*a.n[2]+v*b.n[2]+t*c.n[2]
        const norm=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
        nx*=norm
        ny*=norm
        nz*=norm
        const diffuse=Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2])
        const specular=Math.max(0,nx*half[0]+ny*half[1]+nz*half[2])
        const view=Math.abs(nx*cam.depth[0]+ny*cam.depth[1]+nz*cam.depth[2])
        const edge=(1-Math.min(view,1))**3
        const light=.29+.69*diffuse+.11*nz
        const contrast=material==='boots'?.062:isBall?.026:.031
        const white=contrast*specular**(isBall?34:17)+.023*edge
        let j=offset*4
        if (isBall) {
          const s=u*a.uv[0]+v*b.uv[0]+t*c.uv[0]
          const f=u*a.uv[1]+v*b.uv[1]+t*c.uv[1]
          const addr=(Math.min(tex.height-1,Math.floor(f*tex.height))*tex.width+
            Math.min(tex.width-1,Math.max(0,Math.floor(s*tex.width))))*4
          for (let k=0;k<3;k++) pixels[j++]=encode(textureTable[data[addr+k]]*light+white)
        } else {
          for (let k=0;k<3;k++) {
            const tone=u*a.c[k]+v*b.c[k]+t*c.c[k]
            pixels[j++]=encode(mat[k]*tone*light+white)
          }
        }
        pixels[j]=255
      })
    }
  }
  for (const k in counts) assert(counts[k]>0,'Missing visible '+k)
  smoothShadow(shadow,outW,outH,Math.round(6*zoom))
  const rows=Buffer.alloc((1+outW*4)*outH)
  for (let y=0;y<outH;y++) {
    let cursor=y*(outW*4+1)+1
    for (let x=0;x<outW;x++) {
      const o=(2*y*w+2*x)*4
      const coverage=(pixels[o+3]+pixels[o+7]+pixels[o+w*4+3]+pixels[o+w*4+7])/1020
      const penumbra=Math.max(0,shadow[y*outW+x])*(1-coverage)
      const alpha=coverage+penumbra
      if (alpha>=.5/255) {
        for (let k=0;k<3;k++) {
          const j=o+k
          const value=(pixels[j]+pixels[j+4]+pixels[j+w*4]+pixels[j+w*4+4])*.25
          rows[cursor+k]=Math.round((value+penumbra*(k===0?15:39))/alpha)
        }
        rows[cursor+3]=Math.round(alpha*255)
      }
      cursor+=4
    }
  }
  return png(outW,outH,rows)
}
