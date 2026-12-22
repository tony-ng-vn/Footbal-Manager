"""Derive observers from sealed sources. No changes to the selected solver."""
from pathlib import Path
d=Path(__file__).parent
def get(name):
 return (d.parent/name).read_text().replace("from './lab.mjs'","from '../lab.mjs'")
def replace(s,b,a):
 assert s.count(b)==1,b
 return s.replace(b,a)
s=get('trace.mjs')
s="""import {readFileSync} from 'node:fs'
import {crossing} from './crossing.mjs'
"""+s
s=replace(s,'const dry=',"""const newCaller=process.env.CALLER==='new'
export const caller=newCaller?readFileSync('artifacts/phase1/compression/caller/'+baseContact,'utf8'):stock(baseContact)
export const variant=(version.model==='stock'?(newCaller?'caller':'reference'):(newCaller?'both':'solver'))
export const hashes={solver:version.hash,caller:sha(caller)}
const dry=""")
s=replace(s,'  if(id===url(match)',"""  if(id===url(baseContact)) return format(caller)
  if(id===url(match)""")
s=replace(s,'    let s=stock(baseContact)','    let s=caller')
s=replace(s,"    before('const impulses = joint.changes.map'", """    before('if (!restart) supports(', 'candidates(hit.constraints)')
    before('const impulses = joint.changes.map'""")
s=replace(s,'  const trace={',"""  let swept,segment
  const trace={
    candidates(cs){swept=new Set(cs.map(c=>c.index))},""")
s=replace(s,'      if(!active||!states.size||hi<=lo)return',"""      segment={q,lo,hi,start,end}
      if(!active||!states.size||hi<=lo)return""")
s=replace(s,'        const value={time:t,',"""        const trigger=swept.has(i)
        const event=trigger?crossing(segment,i,travel,D,DT):undefined
        const value={trigger,event,time:t,""")
s=replace(s,'        const previous=states.get(i)',"""        if(!trigger&&newCaller)assert(gap<=1.0001e-9,'Reaction across a support gap')
        const previous=states.get(i)""")
s=replace(s,'        const load={...value,repeat,episode,cause,check}',"""        const load={...value,repeat,episode,cause,check,prior:previous?.t}
        if(previous?.t===t)load.duplicate=true""")
s=replace(s,'    return {starts,playback,finiteSteps:',"""    const groupLoads=groups.flatMap(g=>g.loads)
    const open=groupLoads.filter(h=>!h.trigger&&h.gap>1.0001e-9)
    const fresh=groupLoads.filter(h=>h.trigger)
    const repeated=fresh.filter(h=>h.prior!==undefined&&h.prior>=h.step*DT-1e-12)
    const support={swept:fresh.length,admitted:groupLoads.length-fresh.length,open:open.length,
      sameStepReturns:repeated.length,sameStepAfterGap:repeated.filter(h=>h.event.initialGap>1e-9).length,
      duplicates:groupLoads.filter(h=>h.duplicate).length,maxOpen:Math.max(0,...open.map(h=>h.gap)),
      maxChordGap:Math.max(0,...fresh.map(h=>h.gap)),maxDepthAtEntry:Math.max(0,...fresh.filter(h=>h.event.initialGap>0).map(h=>-h.gap)),
      noPhysicalRoot:fresh.filter(h=>h.event.unreached).length,
      maxTimeMismatch:Math.max(0,...fresh.map(h=>Math.abs(h.event.dt??0)))}
    return {support,starts,playback,finiteSteps:""")
(d/'trace.mjs').write_text(s)
s=get('live.mjs').replace('import {trace,traceData,','import {trace,traceData,variant,hashes,')
s=replace(s,'9866900,9866901','9866900,9866901,9866950,9866951')
s=replace(s,'const info={version,','const info={variant,hashes,version,')
s=replace(s,"if(model==='stock'){","if(variant==='reference'){")
s=replace(s,"if(model!=='stock')assert", "if(variant==='both')assert")
s=replace(s,'const samples=[...watched.match(fixture,{seconds})]',"""const originalRun=meter.trace.run
let nextInput
meter.trace.run=(k,solve,...args)=>{
  if(k===1176&&history)nextInput=sha(args.slice(0,8))
  return originalRun(k,solve,...args)
}
const samples=[...watched.match(fixture,{seconds})]
info.input1176=nextInput""")
(d/'live.mjs').write_text(s)
s=get('steps.mjs')
body=s[:s.index('const rows={},records=')]
body=body.replace('const cases={','export const cases={').replace('function normalize(','export function normalize(')
body=body.replace('const f=(x','export const f=(x')
(d/'controls.mjs').write_text(body)
