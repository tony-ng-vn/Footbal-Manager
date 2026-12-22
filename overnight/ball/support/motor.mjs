import {load,playDrill,save,read,digest,v,url,DT,minus,mag,H,BR} from './probe.mjs'
import {meter} from './metrics.mjs'
import {separationObserver} from './release.mjs'
import assert from 'node:assert/strict'
const [, ,label,key,...models]=process.argv
const {rng}=await import(url('src/random.ts'))
const {drill,contest,pressure,converge,runner,request,rolling}=await import(url('research/contact/drills.ts'))
await load(models)
const cases=[]
const push=(name,c,info)=>cases.push({name,c,info})
for(let n=+key;n<+key+4;n++){
  const random=rng(n+65000)
  const offset=(random()-.5)*.055
  const cut=.32+random()*.21
  const speed=1+random()*2.7
  const pace=1.05+random()*2.1,gap=.009+.031*random(),spin=6+random()*34
  const horizontal=2.6+random()*1.7
  const type=n%2
  for(const s of [1,-1]){
    push(n+'-contest-'+s,contest(s*offset),{offset:s*offset})
    push(n+'-opposed-'+s,pressure(true,cut,type,speed,s*offset),{cut,type,speed,offset:s*offset})
    push(n+'-solo-'+s,pressure(false,cut,0,speed,s*offset),{cut,speed,offset:s*offset})
    const spec={count:2,pace,drift:0,angle:0,gap,shift:s*offset,spin:true,sidespin:s*spin,seconds:.5}
    push(n+'-spin-'+s,converge(spec),spec)
    // Two pressures meet a player asking for a gentle pass while still running.
    const c=pressure(true,cut,0,horizontal,s*offset),cmd=c.command
    c.command=(p,t)=>p.team||t>=cut?cmd(p,t):request({x:6,y:0},0,.25,'pass')
    push(n+'-weak-'+s,c,{horizontal,offset:s*offset,cut})
  }
}
const rows=[],raw=[],stock=new Map()
for(const model of models) {
  const subset=[]
  for(const {name,c,info} of cases) {
    for(const reversed of c.players.length>1?[false,true]:[false]){
      const {options,from}=drill(reversed?{...c,players:[...c.players].reverse()}:c,+key)
      const m=meter(16),paths=separationObserver(m.observe,16)
      const start=digest(from)
      const run=await playDrill(model,{options,from},paths.observe)
      const summary=m.summary(),episode=paths.summary(summary.peak)
      const hits=run.events.filter(e=>['touch','strike'].includes(e.kind))
      assert.equal(hits.length,summary.impulses)
      const id=name+'-'+reversed
      if(!stock.has(id))stock.set(id,{hash:run.hash,start})
      assert.equal(start,stock.get(id).start)
      const row={model,name,reversed,start,info,hash:run.hash,same:run.hash===stock.get(id).hash,
        ...summary,episode,finish:run.ball,
        worstOverlap:Math.max(0,...m.steps.flatMap(s=>s.near.map(([,d])=>-d))),
        maxDeflection:Math.max(0,...m.steps.flatMap(s=>s.ankles.map(([,d])=>Math.hypot(d.x,d.y)))),
        leftover:m.steps.at(-1).pressed>1,
        postReleaseSlow:m.steps.filter(s=>s.t>(info.cut??.4)+.15&&s.pressed&&mag(s.ball.velocity)<.05).length}
      subset.push(row);rows.push(row)
      raw.push({model,name,reversed,groups:m.groups,records:paths.records,jumps:paths.jumps})
    }
  }
  const sum=k=>subset.reduce((a,b)=>a+b[k],0)
  const changed=subset.filter(r=>!r.same).length
  const mirror=[],order=[]
  for(const r of subset) {
    if(r.reversed||!r.name.endsWith('-1')||r.name.endsWith('--1'))continue
    for(const check of ['order','mirror']){
      const o=subset.find(t=>check==='order'?t.reversed&&r.name===t.name:!t.reversed&&r.name.slice(0,-1)+'-1'===t.name)
      if(!o)continue
      const diff=mag(minus(r.finish,{...o.finish,y:check==='mirror'?-o.finish.y:o.finish.y}))
      if(diff>1e-6||r.impulses!==o.impulses||r.strikes!==o.strikes)(check==='order'?order:mirror).push([r.name,diff,r.impulses,o.impulses])
    }
  }
  console.log(model,subset.length,{changed,loads:sum('impulses'),episodes:subset.reduce((a,r)=>a+r.episode.all.distinct,0),strikes:sum('strikes'),worst:Math.max(...subset.map(r=>r.peak.peak)),end:sum('leftover'),residual:sum('excess'),gaps:sum('freshGap'),mirror:mirror.length,order:order.length,postRelease:sum('postReleaseSlow')})
  save(label+'-motor-'+model+'-symmetry.json',{mirror,order})
}
save(label+'-motor.json',rows)
save(label+'-motor-raw.json',raw)
