// Build one offline file and a small, machine-readable geometry receipt.
// Invoke at the root of the reviewed checkout with the low-load guard.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { crc32,inflateSync } from 'node:zlib'
import { base,files,sha,check } from './inputs.mjs'
import { collect } from './geometry.mjs'
import { certify,W,H } from './projection.mjs'
import { draw } from './draw.mjs'
import { html } from './page.mjs'

export const filename='Where is the boot.html'
export const modes=['stock','gait','noEvents']

// Verify the actual embedded image, independent of the triangle projector.
// PNGs from draw() are RGBA8, filter 0, exactly two pixels per diagram unit.
export function checkPng(img,view,diameter) {
  assert.equal(img.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  const chunks=[]
  for (let start=8;start<img.length;) {
    const size=img.readUInt32BE(start)
    const name=img.subarray(start+4,start+8).toString('ascii')
    const data=img.subarray(start+8,start+8+size)
    assert.equal(crc32(img.subarray(start+4,start+8+size)),img.readUInt32BE(start+8+size))
    chunks.push({name,data})
    start+=12+size
  }
  assert.deepEqual(chunks.map(c=>c.name),['IHDR','IDAT','IEND'])
  const hdr=chunks[0].data
  const w=hdr.readUInt32BE(0), h=hdr.readUInt32BE(4)
  assert.deepEqual([w,h,...hdr.subarray(8)],[2*W,2*H,8,6,0,0,0])
  const rows=inflateSync(chunks[1].data), stride=w*4+1
  assert.equal(rows.length,h*stride)
  const alpha=(x,y)=>rows[y*stride+4*x+4]
  const count={opaque:0,light:0,dark:0,red:0}
  for (let y=0;y<h;y++) {
    assert.equal(rows[stride*y],0)
    for (let x=0;x<w;x++) {
      if (alpha(x,y)<245) continue
      const j=y*stride+4*x+1
      count.opaque++
      const r=rows[j],g=rows[j+1],b=rows[j+2]
      if (r>125 && r>g*2 && r>b*1.5) count.red++
      if (r>173 && g>173 && b>173) count.light++
      if (r<75 && g<75 && b<92) count.dark++
    }
  }
  assert(count.red>500 && count.light>500 && count.dark>500 && count.opaque<w*h*.85)
  const [cx,cy]=view.displayBall.map(v=>v*2)
  assert.equal(alpha(Math.floor(cx),Math.floor(cy)),255)
  let right=-1
  for (let x=w-1;x>=0;x--) if (alpha(x,Math.floor(cy))>=128) {right=x+1;break}
  // A faceted match ball and 2x sampling differ slightly from the analytic sphere.
  const edgeError=right-(cx+diameter)
  assert(Math.abs(edgeError)<1.7,'Ball silhouette shifted by '+edgeError+' pixels')
  for (const [side,[xs,ys]] of Object.entries(view.bounds)) {
    let material=0
    for (let x=Math.ceil(xs[0]*2);x<xs[1]*2;x++) for (let y=Math.ceil(ys[0]*2);y<ys[1]*2;y++)
      if (alpha(x,y)>244) material++
    assert(material>800,'Empty shoe area '+side)
  }
  return {width:w,height:h,bytes:img.length,sha256:sha(img),rightEdgeErrorPx:edgeError,...count}
}
export function checkPage(page,images,projection) {
  assert.equal(Buffer.byteLength(page),page.length,'The diagnostic must be ASCII')
  // Event attributes start at a word boundary. The meta attribute "content" is safe.
  const forbidden=page.match(/<(?:script|iframe|frame|link|object|embed|video|audio|canvas|base)\b|\s(?:srcset|href|action|poster|on\w+)\s*=|@import\b|url\s*\(|https?:\/\/|file:\/\/|\/Users\//i)
  assert(!forbidden,'Unexpected markup '+forbidden?.[0])
  assert(page.includes("default-src 'none'; img-src data:; style-src 'unsafe-inline'"))
  assert.equal([...page.matchAll(/\bsrc\s*=/g)].length,3)
  const urls=[...page.matchAll(/src="data:image\/png;base64,([A-Za-z0-9+/=]+)"/g)]
  assert.equal(urls.length,modes.length)
  for (const id of ['stride','empty','guides']) {
    assert.equal(page.split('id="'+id+'"').length,2)
    assert.equal(page.split('for="'+id+'"').length,2)
  }
  for (const key of ['6.050787320338174','396.422 mm','404.209 mm','0.054 mm',
    '370.042 mm','387.929 mm','0.001 mm','39.6 cm gap','120 Hz','55 mm','100 mm',
    '18.2 cm','41.6 cm']) assert(page.includes(key),key)
  const result={}
  for (const [i,mode] of modes.entries()) {
    const bytes=Buffer.from(urls[i][1],'base64')
    assert(bytes.equals(images[mode]),'Unexpected embedded image '+mode)
    result[mode]=checkPng(bytes,projection.states[mode],projection.diameter)
  }
  assert.equal(new Set(Object.values(result).map(v=>v.sha256)).size,3)
  const matrices=[...page.matchAll(/transform="matrix\(([^)]+)\)"/g)]
  assert.equal(matrices.length,6)
  for (const [,s] of matrices) {
    const [a,b,c,d,x,y]=s.split(' ').map(Number)
    check(x,projection.proxy[0],.001)
    check(y,projection.proxy[1],.001)
    const scale=projection.pxPer100mm
    const [right,up]=projection.basis
    for (const [k,n] of [a,b,c,d].entries())
      check(n,scale*[right[0],-up[0],right[1],-up[1]][k],.001)
  }
  return result
}
export async function build() {
  const d=await collect(true)
  const projection=certify(d)
  const {control}=d.measurement.cases
  assert.equal(control.stock.physical.side,'Right')
  assert.equal(control.gait.physical.side,'Left')
  const images=Object.fromEntries(modes.map(mode=>[mode,draw(d,mode)]))
  const page=html(d,images)
  const frames=checkPage(page,images,projection)
  const evidence={
    base,inputs:files,units:'Pitch X,Y and vertical Z in metres. GapMm is positive for clear space. Face numbers are zero-based in the original posed mesh.',
    scope:'One original incident, no continuation. The Away 9 control is a separate receipt and is not shown.',
    ...d.measurement,projection,frames,html:{name:filename,bytes:page.length,sha256:sha(page)}
  }
  return {images,page,evidence}
}
if (import.meta.main) {
  const [out,mode]=process.argv.slice(2)
  assert(out && (!mode || mode==='--compare'),'Expected output directory and optional --compare')
  const {images,page,evidence}=await build()
  const result={
    [filename]:Buffer.from(page),
    'evidence.json':Buffer.from(JSON.stringify(evidence,null,2)+'\n'),
    ...Object.fromEntries(modes.map(k=>['checks/'+k+'.png',images[k]]))
  }
  if (mode==='--compare') {
    for (const [key,bytes] of Object.entries(result))
      assert(bytes.equals(readFileSync(resolve(out,key))),'Repeat differs in '+key)
  } else {
    for (const key in result) assert(!existsSync(resolve(out,key)),'Please select an empty output location')
    mkdirSync(resolve(out,'checks'),{recursive:true})
    for (const [key,bytes] of Object.entries(result)) writeFileSync(resolve(out,key),bytes,{flag:'wx'})
  }
  console.log(mode?'Reproduced all five outputs.':'Wrote the page, evidence and three small source frames.')
  console.log(JSON.stringify({html:evidence.html,intervals:evidence.reference.intervals,frames:evidence.frames},null,2))
}
