// Diagnostic only. No observation here can enter the scoring functions.
// Examine contact derivatives, extrema and altered old ball tails without
// changing the accepted threshold, times, or the geometry.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const load=p=>import(pathToFileURL(resolve('research/phase1',p)))
const {input}=await load('shoe/inputs.mjs')
const {check}=await load('shoe/refine.mjs')
const {reader}=await load('shoe/reference.mjs')
const {A}=await load('encounter/design.mjs')
const {duel,lane}=await load('encounter/duel.mjs')
const {conditions}=await load('encounter/study.mjs')
const {limbScreen}=await load('encounter/limbs.mjs')
const {motion}=await load('feet/feet.mjs')
const {length,sub,scale,dot}=await load('shoe/path.mjs')
const {build}=await load('shoe/bake.mjs')
const {selected}=await load('shoe/choice.mjs')
const {predict}=await load('shoe/collider.mjs')
const rows=JSON.parse(gunzipSync(readFileSync(process.env.S+'/final/fresh.json.gz')))
const screen=limbScreen(),shoes=build(selected)
const worst=key=>rows.filter(r=>r.baseline.code==='same').sort((a,b)=>b.baseline[key]-a.baseline[key])[0]
const cases=new Set([...rows.filter(r=>r.name==='9881544-Left-active'||r.name==='9881572-Right-active'),
  worst('timeMs'),worst('exitDeg'),worst('normalDeg'),worst('absMm')])
const evidence=[]
for (const row of cases) {
  const start=row.start,spec={start,a:lane(A,start),b:start.other}
  const original=duel(start,conditions(spec)[start.arm],screen)
  const data=()=>input(row.name,Object.values(original.people),original.balls[0],{saved:original,stop:original.stop,start})
  const r=data(),w=check(r)
  assert.equal(row.first.kind,w.first.kind)
  assert.equal(row.first.name,w.first.name)
  assert.equal(row.first.step,w.first.step)
  const h=w.first
  const [id,side]=h.name.split('/')
  const person=r.people.find(p=>p.config.id===id)
  const ref=reader(r,person),t=h.step
  const at=x=>ref.material(x,h)
  const key=x=>{
    const f=ref.pose(x), skin=ref.surface(x,side)
    const actions={}
    for(const [key,value] of Object.entries(f.weights)) if(value>1e-7) {
      const track=motion[person.config.side].tracks[key]
      actions[key]=key==='Idle'?f.idle*track.hz:key==='Kick'?Math.max(0,f.kick)*track.hz:f.phase*(track.count-1)
    }
    return {x,actions,skinGap:skin.gapMm,clearance:skin.fitted.clearance,ankle:skin.ankle,
      fittedAnkle:skin.fitted.ankle,heel:skin.heel,toe:skin.toe,material:at(x)}
  }
  const samples=[]
  for(const k of [8,9,10,11,12,13,14,15,16,17]) {
    const dt=2**-k,before=key(t-dt),after=key(t+dt)
    const vel=(a,b)=>scale(sub(a,b),120/dt)
    const left=vel(at(t),before.material),right=vel(after.material,at(t))
    const v=scale(sub(after.material,before.material),60/dt)
    samples.push({k,dtUs:dt*1e6/120,before,after,left,right,v,delta:length(sub(v,h.velocity)),
      closing:dot(sub(v,h.incoming),h.normal),leftRightDelta:length(sub(left,right))})
  }
  const trial=predict(r,motion,shoes,selected)
  assert.equal(trial.step,row.trial.step)
  const poisonFrom=(original.hits[0]?.k??r.until)+1
  for(let i=poisonFrom;i<original.balls.length;i++) original.balls[i]=null
  const clean=data()
  assert.deepEqual(predict(clean,motion,shoes,selected),trial)
  assert.deepEqual(check(clean).first,w.first)
  const summary={name:r.name,prior:row.old?.step,first:h.step,kind:h.kind,deltaMs:row.baseline.deltaMs,
    oldExit:row.baseline.exitDeg,newExit:row.result.exitDeg,commandTicks:r.people.map(p=>p.exit?.tick),
    velocityResidual:h.velocityResidual,closings:samples.map(s=>+s.closing.toFixed(5)),
    deltas:samples.map(s=>+s.delta.toFixed(5)),poisonFrom}
  evidence.push({summary,heldOutcome:row.result,original:row.old,finer:w.tight,
    contact:h,trial,at:key(t),direct:w.direct,samples})
  console.log(JSON.stringify(summary))
}
writeFileSync(process.argv[2],JSON.stringify(evidence)+'\n',{flag:'wx'})
