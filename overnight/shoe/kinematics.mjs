// Read raw reports from disk and reconstruct the independent flight,
// without poses or a geometry reader. Check each time convention separately.
import { readFileSync,writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve,join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const load=p=>import(pathToFileURL(resolve(p)))
const {advance}=await load('src/physics/motion.ts')
const {DT,RADIUS}=await load('src/physics/types.ts')
const {freePath,sub,unit,mix,length,copy,turf,response}=await load('research/phase1/shoe/path.mjs')
const F=process.env.S+'/final'
const radius=(c,h)=>1000*(length(sub(c,h.point))-RADIUS)
const issues=[],summary={}
for(const group of ['validation','broad','material','fresh','transfer','middle','reserve','feet','stride','tracks','supplied']) {
  const rows=JSON.parse(gunzipSync(readFileSync(join(F,group+'.json.gz'))))
  let n=0,nMesh=0,largestChordMm=0,largestFullMm=0,largestMeshMm=0,bodyVetoes=0,down=0
  for(const r of rows) {
    const path=freePath(r.release,Math.ceil(r.until))
    for(const h of [r.old,r.first,r.trial]) {
      if(!h?.applied) continue
      const measured=response(path,h.step,h.velocity,h.normal)
      for(const k of ['incoming','centre','exit','closing','ground']) assert.deepEqual(h[k],measured[k])
    }
    const a=r.first
    if(a.kind==='hit') {
      nMesh++
      largestMeshMm=Math.max(largestMeshMm,Math.abs(radius(path.centre(a.step),a)))
      assert.ok(Math.abs(a.gapMm)<.002 && Math.abs(radius(a.centre,a)-a.gapMm)<1e-7)
      if(a.ground && a.exit[2]<0) down++
    }
    const h=r.trial
    if(h.kind!=='hit')continue
    n++
    if(a.kind==='other') {
      assert.ok(a.step<h.step)
      bodyVetoes++
    }
    const first=Math.floor(h.step*8)/8,last=first+1/8
    const c=mix(path.centre(first),path.centre(last),8*(h.step-first))
    const chordMm=radius(c,h),actualMm=radius(path.centre(h.step),h)
    largestChordMm=Math.max(largestChordMm,Math.abs(chordMm))
    largestFullMm=Math.max(largestFullMm,Math.abs(actualMm))
    const v=unit(sub(c,h.point))
    assert.ok(length(sub(v,h.normal))<1e-6)
    assert.ok(Math.abs(chordMm)<.00001,r.name)
    if(Math.abs(actualMm)>.002) {
      const bounceBefore=advance(copy(path.ball(h.k)),turf,h.fraction*DT)
      const bounceAfter=advance(copy(path.ball(h.k)),turf,(last-h.k)*DT)
      const firstBounce=advance(copy(path.ball(h.k)),turf,(first-h.k)*DT)
      let l=h.k,u=h.k+1
      for(let i=0;i<50;i++) {
        const t=(l+u)/2
        if(advance(copy(path.ball(h.k)),turf,(t-h.k)*DT))u=t
        else l=t
      }
      issues.push({group,name:r.name,first,last,chordMm,actualMm,measuredSkinMm:r.actual.gapMm,
        bounceStep:path.bounces[h.k]?u:null,firstBounce,bounceBefore,bounceAfter,trial:h.step,
        trueStep:a.step,dtMs:r.result.deltaMs,normalDeg:r.result.normalDeg,closingMps:r.result.closingMps,
        before:path.ball(first),at:path.ball(h.step),after:path.ball(last)})
    }
  }
  summary[group]={n,nMesh,largestChordMm,largestFullMm,largestMeshMm,bodyVetoes,down}
}
console.log('Largest chord mm',Math.max(...Object.values(summary).map(x=>x.largestChordMm)))
console.log('Largest reference mm',Math.max(...Object.values(summary).map(x=>x.largestMeshMm)))
for(const x of issues) console.log(x.name,x.chordMm,x.actualMm,x.trial,x.bounceStep,x.trueStep,x.dtMs,x.closingMps)
writeFileSync(process.argv[2],JSON.stringify({summary,issues},null,2)+'\n',{flag:'wx'})
