import {load,traceTo,save,mag,minus,dot,v,D,H,BR,DT,MASS,at,url,energy,distance,scale,spinE} from './probe.mjs'
import {meter} from './metrics.mjs'
import assert from 'node:assert/strict'
const [, , label,...models]=process.argv
const api=await load(models)
const {coupled}=await import(url('src/small-match/rules/compression.ts'))
const b=(x=0,y=0,z=0,vx=0,vy=0,vz=0,w=0)=>({position:v(x,y,z),velocity:v(vx,vy,vz),spin:v(0,0,w)})
const f=(x=0,y=0,swing=0,dx=0,dy=0,facing=0,id='a')=>({x,y,swing,dx,dy,facing,id,plant:1,phase:0})
const launcher=f(-D,0,3),idle=f(0,D,0,0,0,0,'b'),wall=f(D,0,0,0,0,Math.PI,'b')
const examples=[
 ['solo',b(),[launcher]],['tangent',b(),[launcher,idle]],['tangentWide',b(),[launcher,{...idle,y:D+.001}]],
 ['movingOut',b(),[launcher,{...wall,dx:6}]],['movingOutWide',b(),[launcher,{...wall,x:D+.001,dx:6}]],
 ['loaded',b(),[launcher,wall]],['spinningLoad',b(0,0,0,-1,0,0,23),[launcher,wall]],
 ['loadedLate',b(),[launcher,{...wall,x:D+.001}]],['soloSoft',b(D,0,0,-.08),[f()]],
 ['softNoSpin',b(D,0,0,-.20),[f()]],['softSpin',b(D,0,0,-.20,.1,0,11),[f()]],
 ['aboveFace',b(.08,0,H+.001,-1,0,-.03),[f()]],['aboveFaceFast',b(.055,0,H+.001,0,0,-.03),[f(0,0,9)]],
 ['loadedTop',b(.06,0,H),[f()]],['fallSlow',b(.03,0,H+.0001,0,0,-.02),[f()]],
 ['fallTilt',b(.08,0,H+.004,-1,0,-1),[f()]],['lowBelow',b(.08,0,.061,0,0,-1),[f()]],
 ['descendingOut',b(.18,0,.124,1,0,-1),[f(0,0,5)]],['descendingStatic',b(.18,0,.124,0,0,-1),[f(0,0,5)]],
 ['descendingTangent',b(.18,0,.124,0,1,-1),[f(0,0,5)]],['descendingInside',b(.08,0,.124,1,0,-1),[f(0,0,5)]],
 ['oneMmCap',b(.101,0,.124,0,0,-1),[f(0,0,5)]],['oneMmWide',b(.211,0,.124,0,0,-1),[f(0,0,5)]],
 ['lowAtContact',b(.18,0,.119,0,0,-1),[f(0,0,5)]],
 ['sideGlance',b(.06,.205,.124,-10,0,-1),[f()]],['rising',b(.07,0,H,0,0,.02),[f()]],
 ['shallowReturn',b(.08,0,H,0,0,.04),[f()]],['slowRollingOut',b(BR-.001,0,H,.20,0,0),[f()]],
 ['flatTwo',b(0,0,0,.1,0,0,4),[f(-D,0,0,.1),wall]]
]
const report=[]
for(const model of models) {
  const rows=[]
  for(const [caseName,q,positions] of examples){
    function trial(order,sign){
      const players=order.map(p=>({id:p.id,x:p.x*sign,y:p.y*sign,team:p.id==='a'?0:1,facing:p.facing+(sign<0?Math.PI:0),number:8,keeper:false,vx:sign*p.dx,vy:sign*p.dy}))
      const intents=players.map((p,i)=>({facing:p.facing,target:p,action:order[i].swing?'pass':'hold',swing:order[i].swing,reason:'test'}))
      const feet=t=>order.map(p=>({...p,x:(p.x+p.dx*t)*sign,y:(p.y+p.dy*t)*sign}))
      const ball=structuredClone(q)
      for(const a of Object.values(ball)){a.x*=sign;a.y*=sign}
      const args=[ball,players,intents,{start:feet(0),end:feet(DT),spent:new Set()},0]
      const m=meter(),o=m.observe(0,args)
      traceTo(o)
      const result=api.info[model].solve(...args)
      o.finish(result);traceTo()
      const r=structuredClone(result.ball)
      for(const a of Object.values(r)){a.x*=sign;a.y*=sign}
      const first=m.groups[0]
      return {caseName,raw:m.hits.length,events:m.hits.map(h=>[h.id,h.kind,h.u]),spent:args[3].spent.size,
        gap:first?.loads[0].gap,firstV:first?.outSpeed,firstK:first?.dK,spin:first?.dSpin,final:r,
        unused:first?.omissions,groups:m.groups,settles:m.supports}
    }
    const base=trial(positions,1)
    for(const order of [positions,[...positions].reverse()])for(const sign of [1,-1]){
      const row=trial(order,sign)
      assert.deepEqual(base.events,row.events,model+' '+caseName)
      for(const k of ['velocity','position','spin'])assert(mag(minus(base.final[k],row.final[k]))<1e-8,model+' '+caseName+' '+k)
    }
    rows.push(base)
  }
  report.push({model,rows})
  const extract=names=>rows.filter(r=>names.includes(r.caseName)).map(r=>[r.caseName,r.raw,r.firstV?.toFixed(5),r.unused?.length,r.spent])
  console.log(model,JSON.stringify(extract(['solo','tangent','movingOut','loaded','fallSlow','fallTilt','lowBelow','descendingOut','descendingStatic','oneMmCap','descendingTangent','slowRollingOut'])))
}
const levels=[]
for(const w of [0,20]) for(const vx of [0,.1,3]){
  const q=b(0,0,0,0,0,0,w)
  const c={index:0,normal:v(1),foot:v(vx),strike:false}
  for(const fixed of [[],[v(-1)],[v(0,-1)]]){
    const result=coupled(q,[c],fixed)
    levels.push({w,vx,fixed,pre:q,post:result.ball,dK:energy(result.ball)-energy(q),dSpin:spinE(result.ball)-spinE(q),J:scale(result.changes[0].change,MASS)})
  }
}
save(label+'-support.json',{report,levels})
