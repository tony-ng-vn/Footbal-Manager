// Check closest skin at actual strikes and nearby. Interpolated poses
// between 120 Hz samples are not extra physics steps or contact evidence.
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const root = file => import(pathToFileURL(process.cwd()+'/'+file))
const {Vector3}=await root('node_modules/three/build/three.module.js')
const {selection}=await root('research/phase1/duel/archive.mjs')
const {auditCast,surface}=await root('research/phase1/duel/surface.mjs')
const {seek}=await root('research/phase1/encounter/seek.mjs')
const rig=auditCast(), {clips}=selection(process.env.E)
const result={}
for (const [key,c] of Object.entries(clips)) {
  result[key]=[]
  for (const h of c.hits) {
    const times=Array.from({length:161},(_,i)=>h.time+(i-80)/4800)
    let best=Infinity,at,impact,crossings=[]
    let prior
    for (const t of times) {
      const f=seek(c,t)
      rig.place(c.players,f.poses)
      const m=rig.actors.get(h.player).mesh
      const d=surface(m,h.side,new Vector3(...f.centre),c.radius).gapMm
      if(t===h.time) impact=d
      if(prior!==undefined && (d<0)!==(prior<0)) crossings.push([t-1/4800,t])
      if(d<best) { best=d; at=t }
      prior=d
    }
    assert.ok(Number.isFinite(impact) && best<=impact)
    result[key].push({id:h.player,foot:h.side,at:h.time,impactMm:impact,lowestSampleMm:best,lowestAt:at,signChangeBrackets:crossings})
  }
}
console.log(JSON.stringify(result,null,2))
