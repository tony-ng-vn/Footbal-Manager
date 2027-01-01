import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
import {Vector3 as V} from 'three'
import {rest,parents,jointNames,sole,sides} from '../../../src/body/rig.ts'
import {run,marks,trials,start,duration,project,original,fits} from './study.mjs'

const round=(_,v)=>typeof v==='number'?Number(v.toFixed(7)):v
const writing=process.argv.includes('--write')
function save(file,data,spaces){
  const url=new URL(file,import.meta.url)
  const json=JSON.stringify(data,round,spaces)+'\n'
  if(writing) writeFileSync(url,json)
  else {
    const expected=JSON.parse(readFileSync(url,'utf8')), actual=JSON.parse(json)
    delete expected.timing
    delete actual.timing
    assert.deepEqual(actual,expected)
  }
}
const runs=Object.fromEntries(Object.entries(trials).map(([k,v])=>[k,run(v)]))
const {frames,hits}=runs.reconstruction
assert.deepEqual(run(),runs.reconstruction)
assert.equal(hits.length,1)
// At the beginning the numbered (right) thigh leads to the low boot.
assert.ok(frames[0].p.LeftFoot.y > frames[0].p.RightFoot.y)
function checkCut({hits,frames},mirror=false){
  const [hit]=hits
  assert.equal(hit.side,mirror?'Right':'Left')
  assert.deepEqual(hit.support,[mirror?'Left':'Right'])
  const sign=mirror?-1:1
  assert.ok(sign*hit.velocity[0]<0 && hit.velocity[2]>0)
  assert.ok(sign*frames[0].ball.x>0 && sign*frames.at(-1).ball.x<0)
}
for(const [name,trial] of Object.entries(runs)){
  if(name!=='wide')checkCut(trial,name==='mirror')
}
assert.ok(start+hits[0].elapsed>=12.47 && start+hits[0].elapsed<=12.52)
assert.equal(runs.wide.hits.length,0)
assert.ok(runs.wide.frames.every(f=>f.ball.x===runs.wide.frames[0].ball.x))
for(const [i,f] of frames.entries()){
  const m=runs.mirror.frames[i]
  for(const n of [...jointNames,'ball']){
    const a=n==='ball'?f.ball:f.p[n]
    const b=n==='ball'?m.ball:m.p[n.replace(/^Left|^Right/,s=>s==='Left'?'Right':'Left')]
    assert.ok(new V(-a.x,a.y,a.z).distanceTo(b)<1e-9)
  }
  for(const variant of [runs.shifted,runs.wide]) assert.deepEqual(f.p,variant.frames[i].p)
}

function measure({frames,hits},scale=1){
  let bone=0,slide=0,jump=0,minSole=Infinity
  const anchors={}
  for(const [i,{p,q,plants}] of frames.entries()){
    for(const n of jointNames){
      const parent=parents[n]
      if(parent) bone=Math.max(bone,Math.abs(p[n].distanceTo(p[parent])-scale*new V(...rest[n]).distanceTo(new V(...rest[parent]))))
      if(i) jump=Math.max(jump,p[n].distanceTo(frames[i-1].p[n]))
    }
    for(const s of sides){
      const n=s+'Foot'
      const studs=sole.map(v=>new V(...v).multiplyScalar(scale).applyQuaternion(q[n]).add(p[n]))
      minSole=Math.min(minSole,...studs.map(v=>v.y))
      if(!plants.includes(s)){delete anchors[s];continue}
      anchors[s]??=studs
      studs.forEach((v,j)=>slide=Math.max(slide,v.distanceTo(anchors[s][j])))
    }
  }
  assert.ok(bone<1e-8 && slide<1e-8 && minSole>-.001 && jump<.15)
  return {hits,maxBoneErrorM:bone,maxPlantDriftM:slide,minSoleY: minSole,maxJointStepM:jump,
    stepSeconds:frames[1].elapsed,ballEnd:frames.at(-1).ball.toArray()}
}

// Register each image at the shorts to remove pan. Use the same projection for
// the moving body and the frozen comparison. No per-joint fitting here.
function alignment(frozen,frames,subset=()=>true){
  const errors={}
  let sync=0
  for(const [i,mark] of marks.entries()){
    if(!subset(i)) continue
    const frame=frames[Math.round((mark.time-start)*120)]
    sync=Math.max(sync,Math.abs(mark.time-frame.time))
    const f=frozen?frames[0]:frame
    for(const n of ['Head','LeftLeg','RightLeg','LeftFoot','RightFoot','ball']){
      if(!mark[n]) continue
      const [du,dv]=project((n==='ball'?f.ball:f.p[n]).clone().sub(f.p.Hips))
      const u=mark.Hips[0]+du
      const v=mark.Hips[1]+dv
      ;(errors[n]??=[]).push(Math.hypot(mark[n][0]-u,mark[n][1]-v))
    }
  }
  const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
  return {maxGridDifferenceSeconds:sync,bodyMeanPx:mean([...errors.Head,...errors.LeftFoot,...errors.RightFoot]),
    kneeMeanPx:mean([...errors.LeftLeg,...errors.RightLeg]),
    meanPx:Object.fromEntries(Object.entries(errors).map(([k,v])=>[k,mean(v)]))}
}

const checks=Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,measure(v,trials[k].scale)]))
const before=performance.now()
for(let i=0;i<100;i++)run()
const timing={node:process.version,meanMsPerClip:(performance.now()-before)/100,peakProcessKiB:process.resourceUsage().maxRSS}
const baseline=run(original).frames
function compare(subset){
  return {prior:alignment(false,baseline,subset), revised:alignment(false,frames,subset)}
}
const attempts=Object.fromEntries(Object.entries(fits).map(([name,fit])=>{
  const trial=run({fit})
  checkCut(trial)
  return [name,{all:alignment(false,trial.frames),excluded:alignment(false,trial.frames,i=>i%3===0),
    flagged:alignment(false,trial.frames,i=>i===3),motion:measure(trial)}]
}))
const metrics={attempts,checks,moving:alignment(false,frames),frozen:alignment(true,frames),
  prior:alignment(false,baseline),excluded:compare(i=>i%3===0),flagged:compare(i=>i===3),
  worldTruthErrorM:null,timing}
assert.ok(metrics.moving.kneeMeanPx < metrics.prior.kneeMeanPx)
console.log(metrics)
{
  save('metrics.json',metrics,2)
  save('motion.json',{
    source:{sha256:null,interval:[start,start+duration],reportedFps:120,pts:null,grid:'video_view seconds',pixels:[454,245]},
    coordinates:'right handed, +X anatomical left at neutral, +Y up, +Z initial travel, metres and seconds',
    calibration:'1.80 m rest rig, initial pelvis projected near origin, 75 px/m estimated, depth uncalibrated',
    observed:{manualPixels:marks,confidence:'anatomical sides inferred through crossing, null where obscured',sideEvidence:'12.3525 right support under numbered shorts, left heel raised. Left knee passes in front at 12.415.',possibleTouch:[12.47,12.52]},
    inferred:{mapping:'src/body/rig.ts names, world positions, root = Hips, plants by anatomical side',confidence:'low depth and twist confidence',
      frames:frames.map(({p,time,plants})=>({time,plants,joints:Object.fromEntries(jointNames.map(n=>[n,p[n].toArray()]))}))},
    simulated:{hits,ballCentre:frames.map(({time,ball})=>({time,position:ball.toArray()}))}
  })
}
