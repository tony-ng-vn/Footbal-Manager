// Post-freeze observer correction. Never replace caller, responses, or validation harness.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {lab,tap,grid,challenges} from './cases.mjs'
import {parts,partitioned,attempt} from './split.mjs'
import {panel} from './probe.mjs'
const {O,ARM}=process.env
assert.equal(ARM,'candidate')
const {m,M,I,K,r,length,v,add,sub,scale,cross,sha,dot}=lab
const raw=readFileSync(O+'/probe.mjs','utf8')
const src=raw.replace('return {who:id(i),gap:p.gap',`
   const arm=start[i],endBoot=end[i],d=relative(ball.position,arm,s,endBoot.x-arm.x,endBoot.y-arm.y)
   const nn=scale(v(d.x,d.y),1/Math.hypot(d.x,d.y))
   const entrySpeed=dot(sub(ball.velocity,p.v),nn)
   return {entrySpeed,nn,implicit:!('z' in c.change),who:id(i),gap:p.gap`)
assert.notEqual(src,raw)
const id=new URL('./probe.mjs?audit2',import.meta.url).href
const hook=registerHooks({load(name,c,next){if(name===id)return {format:'module',source:src,shortCircuit:true};return next(name,c)}})
const {observe}=await import(id)
hook.deregister()
const {supportFaces}=await import(lab.url('src/small-match/rules/frame.ts'))
const fns=new Map()
for(const n of parts)fns.set(n,await partitioned(n,{probe:true}))
const archive=(key)=>JSON.parse(gunzipSync(readFileSync(O+'/validation-candidate-'+key+'.json.gz'))).results
const file=(key,obj)=>writeFileSync(O+'/'+key+'.json.gz',gzipSync(JSON.stringify(obj,(_,v)=>v instanceof Set||v instanceof Map?[...v]:v),{level:2}))
const restore=entry=>{
 const args=structuredClone(entry.args)
 args[3].spent=new Set(args[3].spent);if(args[3].ankles)args[3].ankles=new Map(args[3].ankles)
 for(let i=5;i<args.length;i++)if(args[i]===null)args[i]=undefined
 assert.equal(sha(args),entry.hash)
 return args
}
const inputs=new Map([...grid('pressure').map(q=>[q.name,q.args]),...Object.entries(challenges()),...panel('record')])
const reports={},ledger=[],capture={}
for(const family of ['dev','fixed','external','fresh']){
 const rows=archive(family)
 const notes={},count={},bad=[],max={}
 function note(k,x,key,limit=1e-7){
   assert.ok(Number.isFinite(x),k)
   if(!max[k]||max[k][0]<x)max[k]=[x,key]
   if(x>limit){count[k]=(count[k]??0)+1;bad.push([k,key,x])}
 }
 let steps=0,events=0,direct=0,reactions=0,presses=0,drives=0,walls=0,turf=0,early=0
 for(const hist of rows){
  const args=family==='fresh'?restore(hist):inputs.get(hist.name)
  assert.equal(sha(args),hist.hash,hist.name)
  const q=observe(fns.get(1),args)
  assert.equal(q.a.hash,hist.trials[0].a.hash)
  steps++
  for(const e of q.events){
    const key=[hist.name,e.t],P=scale(sub(e.after.velocity,e.before.velocity),m)
    let J=v(),L=v(),work=0,body=0,active=false
    events++
    for(const c of e.list){
      const n=c.normal,arm=scale(n,-r)
      let impulse=c.J
      if(c.implicit){
        // The single-boot pivot carries horizontal recoil components only.
        // Rebuild vertical grip from the incoming surface slip, the public
        // Coulomb cap and effective inertia. No outgoing z or spin is used.
        direct++
        assert.equal(e.list.length,1)
        const approach=sub(c.foot,add(e.before.velocity,cross(e.before.spin,arm)))
        const tangent=add(approach,n,-dot(n,approach))
        const limit=(c.swung?.45:.08)*c.jn
        const rate=Math.min(1/(1/m+1/M+r*r/I),limit/(length(tangent)||1))
        impulse=add(scale(n,c.jn),tangent,rate)
        note('xyReconstruction',Math.hypot(impulse.x-c.J.x,impulse.y-c.J.y),key)
      }
      const d=add(c.foot,sub(c.R,impulse),1/M)
      active||=c.swung
      work+=c.work
      body+=.5*M*(dot(d,d)-dot(c.foot,c.foot))
      J=add(J,impulse);L=add(L,cross(arm,impulse))
      if(length(c.R)>1e-12)drives++
      if(!c.cause)reactions++
      note('openingTrigger',c.cause?c.u:-1,key,-1e-12)
      note('gap',c.gap,key,0)
      note('cone',length(add(impulse,n,-dot(n,impulse)))-(c.swung?.45:.08)*c.jn,key)
      if(!c.swung)note('deliveredXY',Math.hypot(d.x-c.delivered.x,d.y-c.delivered.y),key)
    }
    const fixed=supportFaces(e.before.position,0,args[6])
    if(fixed.length===0){
      note('momentum',length(sub(P,J)),key,1e-6)
      note('torque',length(sub(scale(sub(e.after.spin,e.before.spin),I),L)),key)
    }else walls++
    const gain=K(e.after)-K(e.before)+body-work
    note(active?'effectiveSwingGain':'passiveGain',gain,key)
    ledger.push({key,work,gain,active,wall:fixed.length,J,L,P,deltaL:scale(sub(e.after.spin,e.before.spin),I)})
  }
  for(const event of q.loads){
   for(const c of event.list)if(c.jn>0){
     presses++;const s=[hist.name,event.t,c.who]
     note('pressureEntryGap',c.gap,s,0)
     note('pressureEntrySpeed',c.entrySpeed,s,1e-12)
   }
   for(const p of event.path)if(p.jn>0)note('prefixGap',p.gap,[hist.name,event.t,p.j],0)
  }
  for(const g of q.ground)for(const c of g.list)if(c.jn>0){turf++;note('landingGap',c.gap,[hist.name,g.t],0)}
  if(['angled-9887016-0','angled-9887016-1','third-9887001-0','pressure-third-4-2-30','9871850/1/weak/false-42','frame','post-9873724','exact1176','dragReturn','return900','short','long','third','beforeLine','afterLine','late','receding','opposed'].includes(hist.name)){
    const items=[]
    for(const n of (['angled-9887016-0','angled-9887016-1','third-9887001-0','pressure-third-4-2-30','9871850/1/weak/false-42','frame','post-9873724'].includes(hist.name)?parts:[1])){
      const obs=n===1?q:observe(fns.get(n),args)
      const saved=hist.trials.find(t=>t.n===n).a
      assert.equal(obs.a.hash,saved.hash)
      if(obs.a.fault)assert.deepEqual(obs.a.prefix,saved.prefix)
      items.push({n,obs})
    }
    capture[hist.name]={args,items}
  }
 }
 reports[family]={steps,events,direct,reactions,presses,drives,walls,turf,count,max,bad}
 console.log(family,steps,events,direct,count,'momentum',max.momentum?.[0],'torque',max.torque?.[0],'passive gain',max.passiveGain?.[0])
}
writeFileSync(O+'/audited.json',JSON.stringify(reports,null,2))
file('ledger-corrected',ledger)
file('witness',capture)
