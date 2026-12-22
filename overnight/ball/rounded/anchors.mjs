import assert from 'node:assert/strict'
import {load,save,read,live,digest,v,url,DT,traceTo,mag,at,scale,minus,dot,vecAt} from './probe.mjs'
import {flight,trialMeter} from './reference.mjs'
const [,,label,...names]=process.argv
const api=await load(['stock',...names])
const {cos,sin}=await import(url('src/small-match/angles.ts'))
const diag=JSON.parse(read('../support/chosen-dev.json'))[0]
const targets=[[83167,221,5,'away-8'],[2201,213,2,'home-10']]
const starts=[]
if(label==='baseline'){
 for(const [seed,tick,substep,id] of targets){
   let a
   const stock=live(api,'stock','stock',0,(step,args)=>{if(step===tick*6+substep)a=structuredClone(args)},12,seed)
   assert.equal(stock.sampleHash,diag.free.find(x=>x.seed===seed).hash)
   assert.equal(digest(a),diag.fixed.find(x=>x.seed===seed).input)
   const i=a[1].findIndex(p=>p.id===id),feet=a[3]
   const single=[a[0],[a[1][i]],[a[2][i]],{start:[feet.start[i]],end:[feet.end[i]],spent:new Set(feet.spent.has(i)?[0]:[]),ankles:new Map(feet.ankles.has(i)?[[0,feet.ankles.get(i)]]:[])},a[4],...a.slice(5)]
   const encode=x=>JSON.parse(JSON.stringify(x,(_,v)=>v instanceof Set||v instanceof Map?[...v]:v))
   starts.push({seed,tick,substep,id,i,inputHash:digest(a),oneHash:digest(single),full:encode(a),one:encode(single)})
 }
 save('anchor-inputs.json',starts)
}else starts.push(...JSON.parse(read('anchor-inputs.json')))
const results=[]
for(const s of starts){
 const decode=a=>{const x=structuredClone(a);x[3].ankles=new Map(x[3].ankles);x[3].spent=new Set(x[3].spent);for(let i=5;i<x.length;i++)if(x[i]===null)x[i]=undefined;return x}
 const [q,[player],[command],{start:[a],end:[b]}]=decode(s.one)
 const oracle=flight(q,a,b,0,1,at,'cylinder',512)
 const u=oracle.first,n=oracle.firstSample.n
 const instant=at(q,u*DT)
 const swept=scale(minus(b,a),1/DT)
 const foot=v(b.swing*cos(player.facing),b.swing*sin(player.facing))
 const actual=dot(minus(swept,instant.velocity),n),powered=dot(minus(foot,instant.velocity),n)
 const rows=[]
 for(const m of names){
   const run=(full,zero)=>{
     const args=decode(full?s.full:s.one),i=full?s.i:0
     assert.equal(digest(args),full?s.inputHash:s.oneHash)
     if(zero)args[3].end[i].swing=0
     const meter=trialMeter()
     const tr=meter.observe(s.tick*6+s.substep,args)
     traceTo(tr)
     const out=api.info[m].solve(...args);tr.finish(out);traceTo()
     return {loads:meter.loads,ball:out.ball,spent:args[3].spent.has(i)}
   }
   const [full,one,off]=[run(true,false),run(false,false),run(false,true)]
   assert.deepEqual(one.ball,full.ball)
   assert.deepEqual(one.loads.map(h=>[h.id,h.kind,h.u]),full.loads.map(h=>[h.id,h.kind,h.u]))
   rows.push({model:m,full,one,off,same:digest(one.ball)===digest(off.ball),deltaT:one.loads.length?(one.loads[0].u-u)*DT:null})
 }
 const row={seed:s.seed,id:s.id,tick:s.tick,substep:s.substep,inputHash:s.inputHash,oneHash:s.oneHash,q,player,command,a,b,oracle,foot,swept,actual,powered,rows}
 results.push(row)
 console.log(s.seed,u,b.swing,actual,powered,JSON.stringify(rows.map(x=>[x.model,x.one.loads.length,x.one.loads[0]?.kind,x.one.loads[0]?.gap,x.one.spent,x.same])))
}
save(label+'-anchors.json',results)
