// One clock for both panels. Only the film edit has holds.
// Source positions are absolute. A fractional event is never a rounded frame.
import { DT } from '../../../src/physics/types.ts'
import { eventStep, closest, ballPath } from '../skinned/replay.mjs'
import { support } from './lens.mjs'

export const fps=20
export const names={reference:'Moving strike',wide:'Wide miss',otherLane:'Wrong foot'}
export const views={body:'Whole player',boots:'Both boots',plant:'Support boot',
  wide:'High and wide',gap:'Ball gap',flight:'Ball flight'}
export const range=(view,run)=>({
  boots:[70,121],plant:[72,109],wide:[44,144],gap:[108,115]
})[view] ?? [0,run.frames.length-1]
export const clamp=(k,[a,b])=>Math.max(a,Math.min(b,k))
export const anchorFor=(run,side)=>run.frames[91].boots[side==='Right'?0:1].plant
export const inside=(step,span)=>step===clamp(step,span)
export const modes=['original','stride']

export function subjects(data,turf) {
  const scenes={}
  for (const [side,run] of Object.entries(data.sides)) {
    scenes[side]={}
    for (const delivery of Object.keys(names)) {
      const c=run.cases[delivery], hit=c.hits[0]
      const e=hit ?? closest(run.frames,c,data.bootRadius)
      scenes[side][delivery]={side,delivery,run,foot:support(side),
        anchor:anchorFor(run,side),path:ballPath(c,turf),toe:e.side,
        moment:hit?eventStep(hit):e.step,kind:hit?'impulse':'closest'}
    }
  }
  return scenes
}

export function sequence(scenes) {
  const shots=[],frames=[]
  function shot(side,delivery,view,rate,count,pivot,hold=0) {
    const {moment,kind,foot,run}=scenes[side][delivery]
    const centre=view==='plant'?106:moment
    const startFrame=frames.length
    const shot=shots.length+1
    for (let i=0;i<count;i++) {
      const offset=i<pivot?i-pivot:Math.max(0,i-pivot-hold)
      const step=centre+offset*rate/(fps*DT)
      if (!inside(step,range(view,run))) throw Error('Cut outside its measured interval')
      const frame=startFrame+i, freeze=i>=pivot && i<=pivot+hold && hold>0
      frames.push({frame,filmSeconds:frame/fps,shot,side,delivery,view,step,
        sourceSeconds:step*DT,rate:freeze?0:rate,hold:freeze,event:step===moment?kind:null})
    }
    shots.push({shot,side,opposite:foot,delivery,view,rate,startFrame,count,
      startSeconds:startFrame/fps,endExclusiveSeconds:frames.length/fps,
      firstStep:frames[startFrame].step,lastStep:frames.at(-1).step,
      keyFrame:startFrame+pivot,keyStep:centre,holdFrames:hold?hold+1:0,
      eventStep:moment,eventSeconds:moment*DT,event:kind})
  }
  shot('Right','reference','body',1,34,15)
  shot('Right','reference','boots',.25,34,14)
  shot('Right','reference','plant',.1,60,54)
  shot('Left','reference','body',1,34,15)
  shot('Left','reference','plant',.1,60,54)
  shot('Right','wide','wide',.5,34,16)
  shot('Right','otherLane','body',.25,34,16)
  // One second on the exact unsolicited impulse, then resume its real path.
  shot('Right','otherLane','gap',.05,40,11,19)
  return {fps,periodSeconds:1/fps,frameCount:frames.length,durationSeconds:frames.length/fps,
    sourceHz:1/DT,frameIndex:'zero based',shots,frames}
}

export function route(hash,scenes,timeline) {
  const p=new URLSearchParams(hash.replace(/^#/,''))
  const valid=(key,values,fallback)=>values.includes(p.get(key))?p.get(key):fallback
  const side=valid('side',Object.keys(scenes),'Right')
  const delivery=valid('delivery',Object.keys(names),'reference')
  const scene=scenes[side][delivery]
  const options=Object.keys(views).filter(v=>v!=='gap'||delivery==='otherLane')
  const view=valid('view',options,delivery==='reference'?'plant':delivery==='wide'?'wide':'gap')
  const layout=valid('layout',['compare',...modes],'compare')
  const speed=Number(valid('speed',['1','0.5','0.25','0.1','0.05'],view==='plant'?'0.1':view==='gap'?'0.05':'0.25'))
  const number=(key,fallback)=>p.has(key)&&Number.isFinite(+p.get(key))?+p.get(key):fallback
  const step=clamp(number('step',view==='plant'?106:scene.moment),range(view,scene.run))
  const film=clamp(Math.floor(number('film',-1)),[-1,timeline.frameCount-1])
  return {side,delivery,view,step,layout,speed,film}
}
