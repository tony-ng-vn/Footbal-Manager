// Use only the pinned transfer archive. Its files stay in memory.
// The observer reads completed poses before the animator reuses the same mesh.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { check, sha, xyz, mm, local } from './inputs.mjs'

function sources(data) {
  const modules = new Map()
  const patch = data.bytes['transfer.patch'].toString()
  for (const part of patch.split(/^diff --git /m).slice(1)) {
    const rows = part.split('\n')
    const name = rows[0].match(/^a\/research\/phase1\/transfer\/([\w.-]+) /)[1]
    const i=rows.findIndex(line=>line.startsWith('@@ '))
    const count=Number(rows[i].match(/^@@ -0,0 \+1,(\d+) @@/)[1])
    const body=rows.slice(i+1,i+1+count)
    assert.equal(body.length,count)
    assert(body.every(line=>line.startsWith('+')))
    const text=body.map(line=>line.slice(1)).join('\n')+'\n'
    assert.equal(sha(text),data.freeze.sources['research/phase1/transfer/'+name],name)
    modules.set(name,text)
  }
  assert.equal(modules.size,Object.keys(data.freeze.sources).length)
  return modules
}
function replaceOne(text,before,after) {
  assert.equal(text.split(before).length,2,before)
  return text.replace(before,()=>after)
}

async function openArchive(data) {
  const modules=sources(data)
  const root=pathToFileURL(resolve('research/phase1/transfer')+'/')
  const url=name=>new URL(name,root).href
  let observed=modules.get('observe.mjs')
  observed=replaceOne(observed,"readFileSync(new URL('references.json',import.meta.url))",
    JSON.stringify(modules.get('references.json')))
  // Retain the same Float32 rotation channel as the reference Player Lab.
  observed=replaceOne(observed,'      turns+=stockTurns.length',
    '      for(const [step,x,y,z] of stockTurns) if (step<2400) orientation.set([x,y,z],step*3)\n      turns+=stockTurns.length')
  modules.set('observe.mjs',observed+'\nexport const orientation=new Float32Array(400*6*3)\n')
  let picture=modules.get('picture.mjs')
  picture=replaceOne(picture,'export async function pictures(t,targets) {',
    'export async function pictures(t,targets,tap=()=>{}) {')
  picture=replaceOne(picture,'function unassisted(t,targets) {','function unassisted(t,targets,tap) {')
  picture=replaceOne(picture,'plain=unassisted(t,targets)','plain=unassisted(t,targets,tap)')
  picture=replaceOne(picture,'    animator.pose(p)',"    animator.pose(p)\n    tap('gait',h,mesh,p)")
  picture=replaceOne(picture,'        rows[i][mode]=inspect(mesh,at.ball,h.incident.position.z)',
    '        rows[i][mode]=inspect(mesh,at.ball,h.incident.position.z)\n        tap(mode,h,mesh,p,at.ball)')
  modules.set('picture.mjs',picture)
  const virtual=new Map([...modules].map(([name,source])=>[url(name),source]))
  const hook=registerHooks({
    resolve(name,ctx,next) {
      if (name.startsWith('.') || name.startsWith('file:')) {
        const path=new URL(name,ctx.parentURL).href
        if (virtual.has(path)) return {url:path,format:'module',shortCircuit:true}
      }
      if (name==='three' || name.startsWith('three/'))
        return next(name,{...ctx,parentURL:pathToFileURL(process.env.TRANSFER_PACKAGE).href})
      return next(name,ctx)
    },
    load(path,ctx,next) {
      if (virtual.has(path)) return {format:'module',source:virtual.get(path),shortCircuit:true}
      return next(path,ctx)
    }
  })
  try {
    const game=await import(url('observe.mjs'))
    const {pictures}=await import(url('picture.mjs'))
    const {flight}=await import(url('sweep.mjs'))
    const {unpack}=await import(url('receipt.mjs'))
    const THREE=await import('three')
    const {slots}=await local('src/body/surface.ts')
    const {football}=await local('src/body/equipment.ts')
    const {ballOrientation}=await local('src/eleven-view/ball.ts')
    const {Archive}=await local('src/eleven/recording.ts')
    const t=await game.record(data.row.seed,'base',20,20,
      JSON.parse(gunzipSync(data.bytes['original.json.gz'])))
    const r=unpack(data.bytes['receipt-2201.json.gz'])
    const targets=t.hits.filter(h=>h.event.time<=r.seconds)
    assert.equal(game.hash(targets),game.hash(r.hits))
    assert.equal(game.hash(t.roots.slice(0,r.roots.length)),game.hash(r.roots))
    const i=targets.findIndex(h=>h.event.time===data.row.old)
    assert.equal(targets[i-1].event.time,data.row.release)
    const route=flight(t,targets[i-1],targets[i])
    assert.equal(route.chords.length,162)
    assert.equal(route.chords.at(-1).hi,data.h.fraction)
    assert.equal(route.error,0)
    const archive=new Archive()
    archive.append({first:0,count:400,turns:game.orientation,poses:new Float32Array(),
      decisions:new Float32Array(),ages:new Uint8Array(),rows:new Int32Array(),
      reasons:[],events:[],hits:[],changes:[]})
    const ball=football()
    ballOrientation(archive)(data.w.time*20,ball.quaternion)
    // As in the match, swap pitch Y and physical Z to enter Three space.
    ball.position.set(data.w.ball.x,data.w.ball.z,data.w.ball.y)
    ball.updateMatrixWorld(true)
    return {THREE,slots,ball,pictures,targets,t,route,modules:modules.size}
  } finally { hook.deregister() }
}

export async function replay(data, tap) {
  const {targets,t,route,pictures,modules,THREE,slots,ball}=await openArchive(data)
  const rows=await pictures(t,targets,(mode,h,mesh,p,viewBall)=>{
    if (viewBall) {
      check(viewBall.x,h.incident.position.x)
      check(viewBall.y,h.incident.position.y)
    }
    tap?.({mode,h,mesh,p,viewBall,THREE,slots})
  })
  // Byte equality to the original trial detects accidental pose edits.
  const bytes=Buffer.from(JSON.stringify(rows,null,2)+'\n')
  assert.equal(sha(bytes),sha(data.bytes['trial9.json']),'Frozen presentation changed')
  const focal=rows.find(r=>r.time===data.w.time)
  const reference={
    fullDetail:true,transferFiles:modules,originalTrialSha256:sha(bytes),physicalEvents:rows.length,
    samplesHash:t.audit.samplesHash,turnsHash:t.audit.turnsHash,intervals:route.chords.length,
    travelError:route.error,release:route.chords[0].lo,cut:route.chords.at(-1).hi,
    ballQuaternion:ball.quaternion.toArray(),centre:xyz(data.w.ball),
    visualRootOffsetMm:mm(focal.rootDifference),heightOffsetMm:mm(focal.ballHeightDifference),
    shoeMm:Object.fromEntries(['stock','noEvents','noAdapter','gait'].map(mode=>{
      const r=mode==='gait'?focal.unassisted.skin:focal[mode]
      return [mode,{side:r.nearest.side,gap:mm(r.nearest.physical),visible:mm(r.nearest.visible)}]
    }))
  }
  return {reference,rows,ball,THREE}
}

if (import.meta.main) {
  const {inputs}=await import('./inputs.mjs')
  const {reference}=await replay(inputs())
  console.log(JSON.stringify(reference,null,2))
}
