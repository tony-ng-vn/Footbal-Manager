// Recover exact motor and ankle inputs at the remaining failures.
// Preserve the live state and compare versions on that same single step.
import {load,playDrill,read,save,digest,DT,H,RADIUS as R,D,BR,at,vecAt,mag,dot,minus,scale,v,url,energy} from './probe.mjs'
import {saveRaw,rng,play} from './controls.mjs'
import {sample,trialMeter} from './reference.mjs'
import assert from 'node:assert/strict'
const {drill,pressure,request}=await import(url('research/contact/drills.ts'))
const names=['stock','flat','cylinder','precise','catch','unified']
const api=await load(names)
const records=JSON.parse(read('motor-evidence.json')).negative
const encode=args=>JSON.parse(JSON.stringify(args,(_,x)=>x instanceof Set||x instanceof Map?[...x]:x))
const results=[]
for(const rec of records){
 const {key}=rec.r
 const seed=+key.split('/')[0],sign=+key.split('/')[1],step=rec.r.step??rec.r.j
 const r=rng(seed),offset=sign*(.0007+.017*r()),pace=.9+2.2*r(),gap=.005+.013*r(),spin=sign*(6+32*r()),cut=.33+.17*r(),speed=1.4+2.8*r()
 const c=pressure(true,cut,0,speed,offset),cmd=c.command
 c.command=(p,t)=>p.team||t>=cut?cmd(p,t):request({x:6,y:0},0,.25,'pass')
 const dr=drill(c,seed),m=trialMeter()
 let start
 const game=await playDrill('unified',dr,(j,args)=>{if(j===step){start=structuredClone(args);return m.observe(j,args)}})
 if(rec.g)assert.equal(digest(m.groups),digest([...rec.earlier,rec.g]))
 else assert.equal(digest(m.groups),digest(rec.groups))
 const shots=[]
 for(const name of names){
   const copy=structuredClone(start),n=trialMeter(64)
   const {out,tr}=play(api.info[name],copy,step,n)
   const outHash=digest(out)
   if(name==='unified')assert.equal(digest(m.groups),digest(n.groups))
   api.info[name].yieldToBall(copy[3].ankles,copy[3].end,out.ball,copy[6])
   tr.retained(out.ball,copy[3].end,copy[3].ankles)
   const priors=n.loads.filter(h=>h.prior&&h.gap>1e-6)
   const summary={name,outHash,raw:n.loads.length,kinds:n.loads.map(h=>h.kind),open:priors.map(h=>[h.id,h.u,h.gap,h.size]),
       minRetained:n.summary().minRetained,steps:n.steps,groups:n.groups}
   shots.push(summary)
 }
 results.push({key,step,category:rec.category,gameHash:game.hash,inputHash:digest(start),inputs:encode(start),shots})
 console.log(key,step,rec.category,shots.map(r=>[r.name,r.raw,r.open.map(h=>+(1e6*h[2]).toFixed(3)).join('+')||'-',+(r.minRetained*1e3).toFixed(4)].join('/')).join(' '))
}
save('witnesses.json',results)
