import assert from 'node:assert/strict'
import { readFileSync,readdirSync,writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const source=pathToFileURL(resolve('research/phase1')+'/')
const mod=name=>import(new URL(name+'.mjs',source))
const {duel}=await mod('encounter-clock/adapter')
const {measure}=await mod('encounter-clock/measure')
const {incomingAudit}=await mod('encounter-clock/surface')
const {fingerprint,verify}=await mod('encounter/checks')
const {limbScreen}=await mod('encounter/limbs')
const {reader}=await mod('encounter-clock/shoe/reference')
const {freePath}=await mod('encounter-clock/shoe/path')
const {A,B}=await mod('encounter/design')
const root=new URL('./',import.meta.url)
const folder=new URL('fresh/',root)
const selected=[9884007,9884231,9884206,9884017,9884240,9884218]
const screen=limbScreen()
function drift(r,h) {
  const p=r.people[h.player],k=h.k
  const side=h.side==='Left'?'Right':'Left'
  const index=Number(side==='Right')
  const anchor=p.poses[k].boots[index].plant
  const held=!!anchor&&anchor===p.poses[k+1].boots[index].plant
  const ref=reader({path:freePath(r.balls[0],r.balls.length-1)},p)
  const ids=new Set(ref.all[side].flatMap(f=>f.indices))
  const mesh=ref.model.mesh
  const sample=i=>mesh.getVertexPosition(i,mesh.position.clone()).applyMatrix4(mesh.matrixWorld)
  ref.pose(k)
  const points=Array.from(ids,i=>[i,sample(i)]).filter(([i,q])=>Math.abs(q.y)<=.003)
  ref.pose(k+1)
  let d=Infinity,vertex,low=0
  for (const [i,q] of points) {
    const b=sample(i)
    if (Math.abs(b.y)>.003) continue
    low++
    const mm=1e3*Math.hypot(q.x-b.x,q.z-b.z)
    if (mm<d) {d=mm;vertex=i}
  }
  return {through:held&&d<=5,held,low,vertex,mm:d<Infinity?d:null}
}
const rows=[]
for (const file of readdirSync(folder).filter(f=>/^(ordinary|wide)-/.test(f)).sort()) {
  const items=gunzipSync(readFileSync(new URL(file,folder))).toString().trim().split('\n')
  for (const line of items) {
    const {key,side,spec,cases}=JSON.parse(line)
    if (!selected.includes(key)) continue
    for (const arm of ['chosen','retry']) {
      const lanes=[{...spec.a,arm},spec.b]
      const play=ls=>duel(spec.start,ls,screen)
      const r=play(lanes)
      verify(r)
      const fp=fingerprint(r)
      assert.equal(fp,fingerprint(play(lanes.toReversed())))
      assert.equal(fp,fingerprint(play(lanes.map(p=>({...p,id:p.id===A?B:A}))),true))
      const old=cases.original.arms[arm].pair
      const result=measure(r,screen,new Map())
      assert.equal(old.hash,result.hash)
      assert.deepEqual(JSON.parse(JSON.stringify(result.cut)),old.cut)
      const fine=incomingAudit(r,{extra:{divisions:2,pad:2,depth:23}})
      const h=old.marker.events[0]
      const world=h?drift(r,r.hits[0]):null
      const dtUs=Number.isFinite(fine.first.step)&&Number.isFinite(old.shoe.first.step)?
        (fine.first.step-old.shoe.first.step)*1e6/120:null
      const diff=world?.mm!=null&&h?.contactMm!=null?world.mm-h.contactMm:null
      const row={key,side,arm,world,published:h?.contactMm,through:h?.through,diff,dtUs,
        actor:old.shoe.first.name,refined:fine.first.name,surface:old.shoe.state,refinedState:fine.state,
        agree:fine.state===old.shoe.state&&fine.first.name===old.shoe.first.name,
        supportAgree:!h||h.through===null||world.through===h.through}
      rows.push(row)
      if (key===9884007) console.log(key,side,arm,h.contactMm,world.mm,world.through)
    }
  }
}
writeFileSync(new URL('recheck.json',root),JSON.stringify(rows,null,2)+'\n')
console.log({runs:rows.length,actors:rows.filter(x=>x.agree).length,through:rows.filter(x=>x.supportAgree).length,
  material:rows.filter(x=>x.diff!=null).length,worstMm:Math.max(...rows.map(x=>Math.abs(x.diff))),
  worstUs:Math.max(...rows.map(x=>Math.abs(x.dtUs)))})
assert.equal(rows.length,24)
assert.ok(rows.every(q=>q.agree&&q.supportAgree))
