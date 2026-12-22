import {load,playDrill,read,save,digest,DT,H,RADIUS as R,D,BR,at,vecAt,mag,dot,minus,scale,v,url,energy} from './probe.mjs'
import {saveRaw,rng} from './controls.mjs'
import {sample,trialMeter} from './reference.mjs'
import {separationObserver} from './release3d.mjs'
import assert from 'node:assert/strict'
const [,,label,from,to,...names]=process.argv
const {drill,pressure,contest,converge,request}=await import(url('research/contact/drills.ts'))
await load(names)
const rows=[],details=[],before=new Map()
for(const name of names){
 for(let seed=+from;seed<=+to;seed++)for(const sign of [-1,1]){
  const r=rng(seed),offset=sign*(.0007+.017*r()),pace=.9+2.2*r(),gap=.005+.013*r(),spin=sign*(6+32*r()),cut=.33+.17*r(),speed=1.4+2.8*r()
  const spec={count:2,pace,drift:0,angle:0,gap,shift:offset,spin:true,sidespin:spin,seconds:1.2}
  const variants=['contest','weak','solo','press','release','fall']
  for(const kind of variants){
   const c=kind==='contest'?contest(offset):['weak','solo'].includes(kind)?pressure(kind==='weak',cut,0,speed,offset):converge(spec)
   const cmd=c.command
   if(kind==='weak'||kind==='solo')c.command=(p,t)=>p.team||t>=cut?cmd(p,t):request({x:6,y:0},0,.25,'pass')
   if(kind==='release'||kind==='fall')c.command=(p,t)=>t<.5?cmd(p,t):request({x:p.team?3.5:-3.5,y:0},p.facing,0,'chase')
   if(kind==='fall'){c.ball.position.z=.124;c.ball.velocity.z=-1.2}
   for(const reverse of c.players.length>1?[false,true]:[false]){
    const d=drill(reverse?{...c,players:[...c.players].reverse()}:c,seed)
    const key=[seed,sign,kind,reverse].join('/')
    const start=digest(d.from),m=trialMeter(),paths=separationObserver(m.observe,12),steps=[]
    const observer=(j,args)=>{
      const tr=paths.observe(j,args),prior=tr.retained
      tr.retained=(q,feet,ankles)=>{
        prior(q,feet,ankles)
        const gaps=feet.map(f=>sample(q.position,f).gap)
        steps.push({j,q,feet:feet.map(f=>[f.x,f.y]),gaps,angles:[...ankles].map(([i,x])=>[i,x.x,x.y])})
      };return tr
    }
    let game,err
    try{game=await playDrill(name,d,observer)}catch(e){err=e.message}
    const summary=m.summary(),episodes=paths.summary(summary.peak)
    const hits=game?.events.filter(e=>e.kind==='touch'||e.kind==='strike')??[]
    if(!err)assert.equal(hits.length,summary.raw)
    if(!before.has(key))before.set(key,{start,hash:game?.hash})
    assert.equal(before.get(key).start,start)
    const prev=t=>t.j<60
    const firstHalf=m.groups.filter(g=>g.step<60)
    const end=steps.at(-1)
    const ground=steps.filter(t=>t.q.position.z===0).length
    const release=steps.find((t,i)=>t.j>=60&&steps.slice(i).every(x=>x.gaps.every(g=>g>.002)))
    const row={key,seed,sign,kind,reverse,name,start,err,hash:game?.hash,same:before.get(key).hash===game?.hash,
     ...summary,episodes,firstHalf:digest(firstHalf),nFirst:firstHalf.flatMap(g=>g.loads).length,heldHalf:steps.find(t=>t.j===59)?.gaps.filter(g=>g<=.00200001).length,
     heldEnd:end?.gaps.filter(g=>g<=.00200001).length,releaseTime:release?(release.j+1-60)*DT:null,
     min:Math.min(...steps.flatMap(t=>t.gaps)),severe:steps.filter(t=>t.gaps.some(g=>g<-.00200001)).length,ground,steps:steps.length,
     after:m.loads.filter(h=>h.step>=60).length,speed:end?mag(end.q.velocity):0,maxOffset:Math.max(0,...steps.flatMap(t=>t.angles.map(([i,x,y])=>Math.hypot(x,y)))),
     finish:end?.q,labels:hits.map(h=>[h.player,h.kind])}
    rows.push(row)
    details.push({row,groups:m.groups,records:paths.records,steps,jumps:paths.jumps})
   }
  }
 }
 const a=rows.filter(t=>t.name===name),orders=[],mirrors=[]
 for(const r of a){
   if(!r.reverse&&r.kind==='release'){
    const control=a.find(t=>t.kind==='press'&&t.seed===r.seed&&t.sign===r.sign&&t.reverse===r.reverse)
    if(!r.err&&!control.err)assert.equal(r.firstHalf,control.firstHalf)
   }
   if(r.reverse||r.err)continue
   for(const group of ['order','mirror']){
    const pair=a.find(t=>t.seed===r.seed&&t.kind===r.kind&&(group==='order'?t.reverse&&t.sign===r.sign:!t.reverse&&r.sign===1&&t.sign===-1))
    if(!pair||pair.err)continue
    const p=pair.finish.position
    const error=mag(minus(r.finish.position,v(p.x,group==='order'?p.y:-p.y,p.z)))
    if(error>1e-6||r.raw!==pair.raw||r.powered!==pair.powered)(group==='order'?orders:mirrors).push({key:r.key,error,raw:r.raw,other:pair.raw})
   }
 }
 const sum=f=>a.reduce((s,r)=>s+f(r),0)
 console.log(name,a.length,'raw,strike,early,prior,pulls,bad gap,guard',sum(r=>r.raw),sum(r=>r.powered),sum(r=>r.early),sum(r=>r.preload),sum(r=>r.pulls),sum(r=>r.severe),sum(r=>+!!r.err),'order,mirror',orders.length,mirrors.length,'released',a.filter(r=>r.kind==='release'&&r.heldEnd===0).length,'maxExcess',Math.max(...a.map(r=>r.maxExcess)))
 save(label+'-'+name+'-order.json',{orders,mirrors})
}
save(label+'-motor.json',rows);saveRaw(label+'-motor-raw',details)
