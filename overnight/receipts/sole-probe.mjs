import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {registerHooks} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {bound} from './sole-bound.mjs'
const [source,evidence,target]=process.argv.slice(2)
assert.ok(source && evidence && target && !existsSync(target))
const use=p=>import(pathToFileURL(resolve(source,p)))
const url=pathToFileURL(resolve('node_modules/three/build/three.module.js')).href
registerHooks({resolve(name,context,next){return name==='three'?{url,shortCircuit:true}:next(name,name.startsWith('three/')?{...context,parentURL:pathToFileURL(resolve('package.json')).href}:context)}})
const {recording}=await use('recording.mjs')
const {bootIndices,vertex,modelForAudit}=await use('mesh.mjs')
const {player,samePlant,eventStep}=await use('replay.mjs')
const {motion}=await use('../feet/feet.mjs')
const {sides}=await use('../../../src/body/rig.ts')
const {inspect}=await use('audit.mjs')
const archive=recording(resolve(evidence,'feet/follow-through/traces.json.gz'))
const previous=JSON.parse(readFileSync(resolve(evidence,'skinned/evidence/skin.json'),'utf8'))
const read=inspect()
const hashes=Object.fromEntries(['recording.mjs','mesh.mjs','audit.mjs','replay.mjs','../feet/feet.mjs','../../../src/body/animation.ts'].map(n=>[n,createHash('sha256').update(readFileSync(resolve(source,n))).digest('hex')]))
const answer={hz:1/archive.data.dt,version:process.version,hashes,recording:archive.digest,records:{}}
function scan(run,support,range,factor){
  const side=sides.indexOf(support),actor=modelForAudit(),pose=player(actor,motion.Right)
  const indices=bootIndices(actor.mesh,support)
  const order=new Map(indices.map((i,j)=>[i,j]))
  const edges=[],already=new Set(),tri=actor.mesh.geometry.index.array
  for(let i=0;i<tri.length;i+=3){
    const f=[tri[i],tri[i+1],tri[i+2]].map(x=>order.get(x))
    if(f.every(x=>x===undefined))continue
    assert.ok(f.every(x=>x!==undefined))
    for(let j=0;j<3;j++){
      let a=f[j],b=f[(j+1)%3];if(a>b)[a,b]=[b,a]
      const key=indices.length*a+b
      if(!already.has(key)){edges.push([a,b]);already.add(key)}
    }
  }
  function at(k){
    const f=pose(run,k)
    assert.ok(samePlant(f.boots[side].plant,range.anchor),'anchor differs at '+k)
    return indices.map(i=>vertex(actor.mesh,i))
  }
  const tolerances=[1,3,5,10,Infinity]
  const steps=[],near=[],summary={}
  for(const mm of tolerances)summary[mm]={total:0,forward:0,backward:0,missing:0,over5mm:0,peak:0,step:null}
  let a=at(range.start)
  for(let j=range.start*factor;j<=range.end*factor;j++){
    const k=j/factor,b=j===range.start*factor?a:at(k)
    const nearby=b.map((p,i)=>[i,p.x,p.y,p.z]).filter(([i,x,y,z])=>Math.abs(y)<=.003)
    near.push(nearby)
    if(j>range.start*factor){
      const row={end:k,low:1000*Math.min(...b.map(p=>p.y))}
      for(const mm of tolerances){
        const q=bound(a,b,edges,mm*.001)
        const d=q.bound*1000,r=summary[mm]
        assert.ok(Number.isFinite(d))
        r.total+=d
        if(q.axis[0]>=0)r.forward+=d;else r.backward+=d
        if(!q.count)r.missing++
        if(d>5)r.over5mm++
        if(d>r.peak){r.peak=d;r.step=k}
        row[mm]=[d,q.axis[0],q.axis[1],q.count]
      }
      steps.push(row)
    }
    a=b
  }
  let bestMm=Infinity,common=0
  for(const [i] of near[0]){
    const track=near.map(points=>points.find(p=>p[0]===i))
    if(track.includes(undefined))continue
    common++
    const extent=axis=>Math.max(...track.map(p=>p[axis]))-Math.min(...track.map(p=>p[axis]))
    bestMm=Math.min(bestMm,1000*Math.hypot(extent(1),extent(3)))
  }
  if(factor===1){assert.equal(common,range.common);assert.ok(Math.abs(bestMm-range.bestMm)<1e-6)}
  return {factor,vertices:indices.length,edges:edges.length,common,bestMm,summary,steps,near}
}
for(const [side,run] of Object.entries(archive.data.sides)){
  const ref=run.cases.reference
  const [old]=previous[side].reference
  const [saved]=read(run,ref,archive.data.bootRadius)
  assert.deepEqual(JSON.parse(JSON.stringify(saved)),old)
  const k=Math.floor(eventStep(ref.hits[0])),support=side==='Left'?'Right':'Left'
  assert.equal(old.support,support)
  const held=j=>run.frames[j].boots[sides.indexOf(support)].plant
  let start=k,end=k
  while(samePlant(held(k),held(start-1)))start--
  while(samePlant(held(k),held(end+1)))end++
  assert.deepEqual([old.plant.start,old.plant.end],[start,end])
  const sweeps=[1,2,4].map(factor=>scan(run,support,old.plant,factor))
  answer.records[side]={support,step:old.step,replica:old.plant,gap:old.surface.gapMm,sweeps}
  for(const s of sweeps)console.log(support,s.factor,s.bestMm.toFixed(2),Object.entries(s.summary).map(([t,r])=>[t,r.total.toFixed(3),r.missing].join('/')).join(' '))
}
writeFileSync(target,JSON.stringify(answer)+'\n',{flag:'wx'})
