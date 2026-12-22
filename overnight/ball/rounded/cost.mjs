// Rotate order in a single warm process. Time only stepBall with a private spent set.
import {load,live,save,digest,v,H,D,BR,DT,url,sources,ankles} from './probe.mjs'
import assert from 'node:assert/strict'
const [,,label,...models]=process.argv
const api=await load(models,false)
const {runner,request}=await import(url('research/contact/drills.ts'))
const {rng}=await import(url('src/random.ts'))
const tape=[]
for(const seed of [83167,2201]){
  const before=tape.length
  live(api,'stock','stock',0,(step,args)=>{tape.push(structuredClone(args))},12,seed)
  assert.equal(tape.length-before,1440)
}
const random=rng(9871350)
const elevated=[]
for(let i=0;i<512;i++){
  const p=runner(-.4,0),f={x:0,y:0,phase:0,swing:0,plant:-1}
  const row=i%4,down=.5+2*random(),speed=6+10*random()
  const ball=row===0?{position:v(.075*random(),0,H+.003),velocity:v(0,0,-down),spin:v()}:
    {position:v(speed*.006,row===1?.18+(random()-.4)*.024:row===2?.075+random()*.08:.195+random()*.025,H+(row===1?-.04:row===2?.003:.8)),velocity:v(-speed,0,-down),spin:v(0,0,120*random()-60)}
  elevated.push([ball,[p],[request(p,0)],{start:[f],end:[f],spent:new Set(),ankles:new Map()},0])
}
function play(solve,[q,p,c,feet,...rest]){return solve(q,p,c,{...feet,spent:new Set(feet.spent)},...rest)}
function bench(cases,tag) {
  const baseline=cases.map(row=>play(api.info.stock.solve,row))
  const receipt=cases.map(row=>digest(row)),results=[]
  for(const model of models){
    const solve=api.info[model].solve
    let same=0,both=0,lost=0,gained=0,changedLoads=0,count=0
    const signatures=cases.map((row,i)=>{
      const r=play(solve,row),a=baseline[i].contacts,b=r.contacts
      if(a.length) b.length?both++:lost++
      else if(b.length)gained++
      if(a.length!==b.length)changedLoads++
      count+=b.length
      if(digest(r)===digest(baseline[i]))same++
      return digest(r)
    })
    results.push({model,count,same,both,lost,gained,changedLoads,digest:digest(signatures),cpuMs:[],elapsedMs:[]})
  }
  const loops=tag==='match'?2:1
  for(let n=0;n<models.length*3;n++){
    for(let k=0;k<models.length;k++){
      const r=results[(k+n)%models.length],solve=api.info[r.model].solve
      const t=process.cpuUsage(),now=performance.now()
      let contacts=0
      for(let j=0;j<loops;j++)for(const row of cases)contacts+=play(solve,row).contacts.length
      const elapsed=performance.now()-now,{user,system}=process.cpuUsage(t)
      assert.equal(contacts,loops*r.count)
      if(n<models.length)continue
      r.cpuMs.push((user+system)/1000/loops);r.elapsedMs.push(elapsed/loops)
    }
  }
  assert.deepEqual(cases.map(row=>digest(row)),receipt)
  for(const r of results) {
    const a=[...r.cpuMs].sort((a,b)=>a-b)
    r.median=(a[a.length/2-1]+a[a.length/2])/2
    r.usEach=1000*r.median/cases.length
    r.ratio=r.median/results[0].median
    console.log(tag,r.model,cases.length,r.count,r.same,r.both,r.lost,r.gained,r.median.toFixed(4),r.usEach.toFixed(4),r.ratio.toFixed(3))
  }
  return {tag,n:cases.length,inputs:digest(receipt),results}
}
assert.equal(models[0],'stock')
save(label+'-cost.json',{node:process.version,versions:models.map(m=>[m,digest(sources[m]),digest(ankles[m])]),panels:[bench(tape,'match'),bench(elevated,'elevated')]})
