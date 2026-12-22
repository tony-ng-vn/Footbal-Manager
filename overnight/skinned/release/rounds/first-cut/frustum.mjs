// The film and every halfway point in an uninterrupted shot. Also check a
// finer-than-120 Hz grid for both stationary details and a responsive layout.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { motion,turf } from '../feet/feet.mjs'
import { recording } from '../skinned/recording.mjs'
import { modelForAudit } from '../skinned/mesh.mjs'
import { topology } from '../stance/geometry.mjs'
import { lens,guide } from './lens.mjs'
import { scaleMesh } from './screen.mjs'
import { all,min,max,box,edges,occluded,pixels,sight,sphere } from './bounds.mjs'
import { pair } from './pair.mjs'
import { subjects,sequence,range } from './plan.mjs'

const [file,output]=process.argv.slice(2)
const {data,digest}=recording(file),scenes=subjects(data,turf)
const {frames}=sequence(scenes),{players,sample}=pair(modelForAudit,motion.Right)
const result={digest,panels:[[512,464],[372,526],[386,280],[920,500]],samples:0,
  film:0,between:0,other:0,exact:[],checks:{},motion:{},failures:[]}
for (const p of players) p.model.shapes={Left:topology(p.mesh,'Left'),Right:topology(p.mesh,'Right')}
const fixed=new Map()
function fail(reason,id,step,mode) {
  result.failures.push({reason,id,step,mode})
}
function check(item,category) {
  const {side,delivery,step,view}=item
  const scene=scenes[side][delivery], {run,anchor,foot}=scene
  const {frame,ball}=sample(scene,step,view,512/464)
  const b=ball.position
  const full=['body','wide','flight'].includes(view)
  const targetBall=['gap','flight','wide'].includes(view)||step===scene.moment&&view!=='plant'
  const geometry=players.map(p=>{
    const cloud=all(p.model)
    const shoe=s=>p.model.shapes[s].indices.map(i=>cloud[i])
    const focus=full?cloud:view==='boots'?[...shoe(side),...shoe(foot)]:shoe(foot)
    return {cloud,focus,p}
  })
  result[category]++
  if (category==='other' && view==='flight') result.otherFlights=(result.otherFlights||0)+1
  const bars=guide(anchor,side),ticks=bars.slice(1).map(v=>new Vector3(v.x,.0005,v.z))
  for (const [width,height] of result.panels) {
    const id=[view,width].join('-')
    const cam=lens(view,side,width/height,frame,b,anchor,run)
    const d=result.checks[id]??={frames:0,subject:1e6,depth:1e6,smallestHeight:1e6,
      ballRequired:0,ballVisible:0,ballMargin:1e6,minCameraY:1e6}
    d.frames++
    d.minCameraY=Math.min(d.minCameraY,cam.position.y)
    if (view==='plant'||view==='gap'||view==='wide') {
      const name=side+'-'+id
      const key=[...cam.matrixWorld.toArray(),...cam.projectionMatrix.toArray()]
      if (!fixed.has(name)) fixed.set(name,key)
      assert.deepEqual(key,fixed.get(name))
    }
    const ballMargin=sphere(b,cam,width,height)
    if (ballMargin>0) d.ballVisible++
    if (targetBall) {
      d.ballRequired++
      d.ballMargin=Math.min(d.ballMargin,ballMargin)
      if (ballMargin<0) fail('Ball',id,step)
    }
    if (width===512 && category==='film') {
      const cut=result.motion[item.shot]??={view,source:[],inFrame:[]}
      cut.source.push(step)
      if (ballMargin>=0) cut.inFrame.push(step)
    }
    let ruler
    if (view==='plant') {
      ruler=box(edges(bars),cam,width,height)
      const q=ticks.map(p=>pixels(p,cam,width,height))
      const majors=q.slice(2).map((v,i)=>Math.hypot(v[0]-q[i][0],v[1]-q[i][1]))
      d.minMajor=Math.min(d.minMajor??1e6,min(majors))
      d.ruler=Math.min(d.ruler??1e6,ruler.margin)
      if (ruler.margin<0||ruler.near<cam.near||ruler.far>cam.far) fail('Ruler',id,step)
    }
    for(const {cloud,focus,p} of geometry) {
      result.samples++
      const bounds=box(focus,cam,width,height)
      d.subject=Math.min(d.subject,bounds.margin)
      d.smallestHeight=Math.min(d.smallestHeight,bounds.height)
      d.depth=Math.min(d.depth,bounds.near)
      if (bounds.margin<0 || bounds.near<cam.near || bounds.far>cam.far) fail('Subject',id,step,p.mode)
      if (ruler) {
        d.shoeToGuide=Math.min(d.shoeToGuide??1e6,ruler.t-bounds.b)
        // If the entire body and sphere are outside a band there is no ray
        // intersection. Otherwise test each tick against every triangle.
        const silhouette=box(cloud,cam,width,height)
        const blocks=occluded(p.model,cam,cloud)
        for (const t of ticks) {
          d.tickChecks=(d.tickChecks||0)+1
          const hidden=blocks(t,b)
          if (hidden!==null) fail('Occlusion '+hidden,id,step,p.mode)
        }
        d.bodyToGuide=Math.min(d.bodyToGuide??1e6,ruler.t-silhouette.b)
      }
      if (view==='gap' && step===scene.moment && category==='other') {
        const q=sight(p.model,foot,cam,width,height,b)
        result.exact.push({side,width,mode:p.mode,...q})
        if (p.mode==='stride' && (q.gapMm<=10||q.separationPx<=0||q.blocked!==null))
          fail('Hidden separation',id,step,p.mode)
        if (p.mode==='original' && q.gapMm>=-10) fail('Lost overlap',id,step,p.mode)
      }
    }
  }
}
for (const [i,item] of frames.entries()) {
  check(item,'film')
  const next=frames[i+1]
  if (next?.shot===item.shot && next.step!==item.step) check({...item,step:(item.step+next.step)/2},'between')
}
for (const side of ['Right','Left']) {
  const scene=scenes[side].reference
  const ruler=scaleMesh(scene.anchor,side)
  ruler.updateMatrixWorld()
  const bars=guide(scene.anchor,side)
  for (const [i,child] of ruler.children.entries()) {
    const bar=bars[i]
    assert.ok(child.material.depthTest && !child.material.transparent)
    assert.deepEqual(child.position.toArray(),[bar.x,.0005,bar.z])
    assert.deepEqual(child.scale.toArray(),[bar.w,1,bar.d])
  }
  for (const [view,delivery,sub] of [['plant','reference',4],['gap','otherLane',4],
    ['boots','reference',2],['wide','wide',2],['flight','reference',.25],
    ['flight','wide',.25],['flight','otherLane',.25],['body','reference',.5]]) {
    const [a,b]=range(view,scene.run)
    for(let j=a*sub;j<=b*sub;j++) check({side,delivery,step:j/sub,view},'other')
    check({side,delivery,step:scenes[side][delivery].moment,view},'other')
  }
}
for (const q of Object.values(result.checks)) if (!q.ballRequired) delete q.ballMargin
result.distinctFixedCameras=fixed.size
for (const [id,q] of Object.entries(result.motion)) {
  console.log(id,q.view,'frames with sphere',q.inFrame.length,'/',q.source.length,
    Math.round(min(q.inFrame)),Math.round(max(q.inFrame)))
}
for (const [id,q] of Object.entries(result.checks)) console.log(id,'margin',q.subject.toFixed(2),'required ball',
  q.ballMargin?.toFixed(2),'guide',q.ruler?.toFixed(2),'gestures',q.tickChecks??0)
console.log('samples',result.samples,'midpoints',result.between,'failures',result.failures.length,result.failures.slice(0,2))
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
assert.equal(result.failures.length,0)
