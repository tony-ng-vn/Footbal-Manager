import {v,DT,at,vecAt,D,BR,H,RADIUS as R,load,digest,save,traceTo,mag,minus} from './probe.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import {saveRaw,play,mirror,ball,boot,player,command,oracle,rng} from './controls.mjs'
import assert from 'node:assert/strict'
const [,,label,from,to,...names]=process.argv
const api=await load(names)
const details=[],rows=[]
function run(seed,sign,reverse,type,name){
 const info=api.info[name],random=rng(seed)
 const z=[0,.005,.03,.075,.11,.12,.124,.131][seed%8],down=z===0?0:z===.005?-.08:-.12-1.4*random()
 const pace=.4+1.4*random(),offset=.0003+.003*random(),spin=(random()-.5)*15
 const pinch=type==='pinch',solo=type==='solo'
 let q=mirror(pinch?ball(0,0,z,-6,0,0):ball(0,offset,z,0,0,down,0,0,spin),sign)
 const dirs=solo?[1]:reverse?[-1,1]:[1,-1]
 const path=t=>dirs.map(dir=>{
   const f=t<=.1?t:.1-1.5*(t-.1)
   const x=pinch?(dir===1?-D+4*t:D+.03-4*t):type==='away'&&dir===-1?D+.002+pace*t:dir*(-D-.002+pace*f)
   return boot(sign*x)
 })
 const ps=dirs.map(dir=>player(sign*dir,dir===1?0:1)),orders=ps.map(p=>command(p)),spent=new Set(),ankles=new Map()
 let start=path(0)
 const m=trialMeter(pinch?32:8)
 let err,peakOffset=0
 for(let j=0;j<(pinch?1:42);j++){
   const end=path((j+1)*DT)
   info.recover(ankles,end,q,start)
   try{
    const {out,tr}=play(info,[q,ps,orders,{start,end,spent,ankles},0],j,m)
    q=out.ball
    info.yieldToBall(ankles,end,q);tr.retained(q,end,ankles)
    for(const [i,f] of ankles)peakOffset=Math.max(peakOffset,mag(f))
    start=end
   }catch(e){err=e.message;break}
 }
 const s=m.summary()
 const data={seed,sign,reverse,type,name,z,down,offset,pace,spin}
 const post=m.loads.filter(h=>h.time>.1+1e-9),retained=m.steps.flatMap(t=>t.gaps.filter(g=>g.gap<-.00200001))
 const summary={...data,...s,err,peakOffset,retained:retained.length,after:post.length,final:m.steps.at(-1)?.gaps.map(g=>g.gap),state:q,
   endAnkles:ankles.size,canon:digest(m.groups.map(g=>[g.u,g.step,g.q,g.out,g.loads.map(l=>[l.id,l.J]).sort()]))}
 const raw={...data,groups:m.groups,err,steps:m.steps,segments:m.segments.map(t=>({step:t.step,lo:t.lo,hi:t.hi,
    sweeps:t.sweeps.map(a=>({id:a.id,a:a.a,b:a.b,u:a.first,g:a.best.g,t:a.best.u}))}))}
 details.push(raw);rows.push(summary)
 return summary
}
for(const name of names){
 for(let seed=+from;seed<=+to;seed++){
   for(const sign of [-1,1])for(const type of ['solo','two','away']){
     run(seed,sign,false,type,name)
     if(type==='two')run(seed,sign,true,type,name)
   }
 }
 for(const sign of [-1,1])for(const reverse of [true,false])for(const k of [0,1]){
   // Original +4/-4 m/s 30 mm asymmetric control. No randomized element.
   run(k,sign,reverse,'pinch',name)
 }
 const s=rows.filter(t=>t.name===name),pin=s.filter(t=>t.type==='pinch')
 console.log(name,'pinch',pin.map(t=>[t.z,t.raw,t.err??'-',t.preload]).slice(0,2),'errors',pin.filter(t=>t.err).length)
 for(const kind of ['ground','raised']){
  const p=s.filter(t=>t.type!=='pinch'&&(kind==='ground'?t.z===0:t.z!==0))
  if(!p.length)continue
  const sum=f=>p.reduce((s,r)=>s+f(r),0)
  const ordered=p.filter(t=>t.reverse&&t.canon!==p.find(o=>!o.reverse&&o.seed===t.seed&&o.sign===t.sign&&o.type==='two').canon)
  const mirrored=p.filter(t=>t.sign===-1&&mag(minus(mirror(t.state,-1).velocity,p.find(o=>o.sign===1&&t.seed===o.seed&&t.type===o.type&&o.reverse===t.reverse).state.velocity))>1e-7)
  console.log(kind,'n/raw/fresh/prior/excess/after/errors/order/sym/release/retained',p.length,sum(t=>t.raw),sum(t=>t.early),sum(t=>t.preload),sum(t=>t.unjustified),sum(t=>t.after),sum(t=>+!!t.err),ordered.length,mirrored.length,sum(t=>+(Math.min(...t.final)<=.002)),sum(t=>t.retained),'min.ret, min.sweep, max energy',Math.min(...p.map(t=>t.minRetained)).toFixed(7),Math.min(...p.map(t=>t.minSweepGap)).toFixed(7),Math.max(...p.map(t=>t.maxExcess)).toFixed(7))
 }
}
save(label+'-pressure-summary.json',rows)
saveRaw(label+'-pressure-raw',details)
