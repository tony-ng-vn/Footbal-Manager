// Measure the actual ankle-to-sole-goal residual, without posing a target
// or touching the solver. Pinpoint an existing reach cutoff on a held row.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const load=p=>import(pathToFileURL(resolve('research/phase1',p)))
const {input}=await load('shoe/inputs.mjs')
const {reader}=await load('shoe/reference.mjs')
const {A}=await load('encounter/design.mjs')
const {duel,lane}=await load('encounter/duel.mjs')
const {limbScreen}=await load('encounter/limbs.mjs')
const {sub,length}=await load('shoe/path.mjs')
const row=JSON.parse(gunzipSync(readFileSync(process.env.S+'/final/fresh.json.gz')))
  .find(r=>r.name==='9881544-Left-active')
const h=row.first,{start}=row
assert.equal(h.kind,'unresolved')
const scene=duel(start,[lane(A,start),start.other],limbScreen())
const r=input(row.name,Object.values(scene.people),scene.balls[0],{saved:scene,stop:scene.stop})
const ref=reader(r,scene.people[A])
function sample(step) {
  const b=ref.pose(step).boots[0]
  const s=ref.surface(step,'Left')
  const [x,y,z]=s.ankle
  const residualUm=1e6*Math.hypot(x-b.ankle.x,y-b.ankle.y,s.lowMm*.001-b.clearance)
  return {step,beforeUs:(h.step-step)*1e6/120,yaw:b.yaw,ankle:[x,y,z],
    goal:[b.ankle.x,b.ankle.y,z+b.clearance-s.lowMm*.001],residualUm,
    gapMm:s.gapMm,point:ref.material(step,h)}
}
let left=sample(h.step-1/2048),right=sample(h.step)
assert.ok(left.residualUm<1 && right.residualUm>10)
for(let i=0;i<27;i++) {
  const middle=sample((left.step+right.step)/2)
  if(middle.residualUm<1)left=middle
  else right=middle
}
const report={name:r.name,originalKind:h.kind,at:sample(h.step),left,right,
  distanceCutoffUm:1e6*Math.sqrt(1e-9),jumpUm:1e6*length(sub(left.point,right.point))}
console.log('before us',left.beforeUs,'yaw',left.yaw,right.yaw,'gap mm',left.gapMm,right.gapMm,
  'goal residual um',left.residualUm,right.residualUm,'jump um',report.jumpUm)
writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'})
