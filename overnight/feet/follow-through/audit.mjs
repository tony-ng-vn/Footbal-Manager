import {readFileSync,writeFileSync} from 'node:fs'
const data = {}
for (const group of ['dev', 'challenge', 'validation', 'fresh']) {
  const d=JSON.parse(readFileSync(new URL(group+'.json',import.meta.url)))
  const {rows,...summary} = d
  const source=rows.map(r=>({...r.candidate,name:r.name,requested:r.input.side,control:r.plant,ordinary:r.stride}))
  const count=f=>source.filter(f).length
  const min=a=>a.length?Math.min(...a):null
  const max=a=>a.length?Math.max(...a):null
  const good=source.filter(m=>m.ok && m.launched)
  const ok=source.filter(m=>m.ok)
  const hits=source.flatMap(m=>m.contacts)
  const fail=source.filter(m=>!m.ok)
  const measure=(g,k)=>g.map(m=>m[k])
  const change = (v,w) => Math.hypot(...['x','y','z'].map(k=>v[k]-w[k]))
  const samePlant=source.filter(m=>m.plantLagMs===0)
  const travel=m=>m.travel!==null&&m.travel>=.5&&m.minSpeed>0
  const paired=(a,b)=>source.filter((r,i)=>!(i%2)&&a(r)&&a(source[i+1])&&b(r)&&b(source[i+1])).length
  const detail = {
   count:source.length, launched:count(m=>m.launched),success:ok.length,driven:good.length,
   drivenMirrored:paired(r=>r.ok,r=>r.launched),
   drivenThrough:good.filter(m=>m.rig.through).length,drivenSustained:good.filter(m=>m.rig.sustained).length,
   supportFail:ok.filter(m=>!m.rig.through).map(m=>[m.name,m.requested,m.rig.contactMm,m.rig.soleMm]),
   wrong:source.filter(m=>m.hits&&m.side!==m.requested).map(m=>[m.name,m.requested,m.side,m.part,m.launched]),
   heelFirst:count(m=>m.part==='heel'&&m.side===m.requested),
   drivenWithLaterTouch:good.filter(m=>m.hits>1).map(m=>[m.name,m.requested,m.hits,m.contacts[1].time-m.time]),
   multi:count(m=>m.hits>1),maxHits:max(source.map(m=>m.hits)),laterTouches:hits.length-count(m=>m.hits),
   maxGapMm:max(hits.map(c=>Math.abs(c.gapMm))),maxFirstGapMm:max(source.filter(m=>m.hits).map(m=>Math.abs(m.gapMm))),
   minClosing:min(hits.map(c=>c.closing)),zeroFraction:hits.filter(c=>c.fraction===0).length,
   upstreamDv:max(good.map(m=>change(m.contacts[0].at,m.contacts[0].before))),
   downstreamDv:max(good.map(m=>change(m.contacts[0].at,m.contacts[0].after))),
   minTravel:min(measure(good,'travel')),maxTravel:max(measure(good,'travel')),minRootSpeed:min(measure(good,'minSpeed')),
   minimumExitForward:min(good.map(m=>m.out.x)),maxMarkerErrorMm:max(good.map(m=>m.rig.markerErrorMm)),
   maxVelocityError:max(good.map(m=>m.rig.velocityError)), maxToeRmsMm:max(measure(good,'toeRmsMm')),
   maxPlantLagMs:max(source.map(m=>Math.abs(m.plantLagMs))),sameTime:samePlant.length,
   samePlacement:count(m=>m.plantShiftMm===0), maxRejoinTime:max(measure(source,'rejoin')),
   over12:count(m=>m.maxSpeed>12),over130:count(m=>m.exitBrake>130),
   lowerExitBrake:count(m=>m.exitBrake<m.control.exitBrake),higherExitBrake:count(m=>m.exitBrake>m.control.exitBrake),
   minActiveExitBrake:min(source.filter(m=>m.launched).map(m=>m.exitBrake)),maxActiveExitBrake:max(source.filter(m=>m.launched).map(m=>m.exitBrake)),
   failedButTraveled:fail.filter(travel).length,
   largestBursts:source.filter(m=>m.hits>2).slice(0,5).map(m=>[m.name,m.requested,m.hits,m.contacts.map(c=>[c.time,c.gapMm,c.part,c.closing])]),
   largestError:good.toSorted((a,b)=>b.rig.markerErrorMm-a.rig.markerErrorMm).slice(0,1).map(m=>[m.name,m.requested,m.rig])
  }
  data[group]={...summary,detail}
  console.log(group,d.repeats,d.sameMetrics,d.mismatches.length,JSON.stringify({...detail,supportFail:detail.supportFail.length,wrong:detail.wrong.length,drivenWithLaterTouch:detail.drivenWithLaterTouch.length,largestBursts:undefined}))
}
writeFileSync(new URL('audit.json',import.meta.url),JSON.stringify(data,null,2)+'\n')
