import { pathToFileURL } from 'node:url'
const local = file => import(pathToFileURL(process.cwd()+'/research/phase1/duel/'+file))
const { selection } = await local('archive.mjs')
const { auditCast,surface } = await local('surface.mjs')
const { seek } = await local('../encounter/seek.mjs')
const { Vector3 } = await import(pathToFileURL(process.cwd()+'/node_modules/three/build/three.module.js'))
const rig = auditCast(),{clips} = selection(process.env.E)
const proof = {}
for (const [key,c] of Object.entries(clips)) for (const p of c.players) {
  if (c.hits.find(h=>h.player===p.config.id)) continue
  let min=Infinity, low, count=0, coarse=0
  const {mesh} = rig.actors.get(p.config.id)
  function test(t) {
    const f=seek(c,t)
    rig.place(c.players,f.poses)
    const a=f.poses.find(m=>m.id===p.config.id)
    if (Math.hypot(a.x-f.centre[0],a.y-f.centre[2])>1.9) return
    for (const side of ['Left','Right']) {
      const d=surface(mesh,side,new Vector3(...f.centre),c.radius).gapMm
      if(d<min) {min=d;low={t,side}}
    }
    count++
  }
  for(let j=0;j<=480;j++)test(j/240)
  coarse=min
  for(let j=-80;j<=80;j++)test(p.near.time+j/4800)
  for(const h of c.hits)test(h.time)
  proof[key]={landmarkMm:p.near.gap*1000,coarse,min,low,count}
  if (!(min>0)) process.exitCode=1
}
console.log(JSON.stringify(proof,null,2))
