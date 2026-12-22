// No generated outcomes. The floor is inactive. A supported ball at rest
// persists until the last real cap leaves. A free ball obeys the stock advance.
import {load,read,save,digest,DT,H,RADIUS as R,D,BR,at,vecAt,mag,dot,minus,scale,v,url,energy} from './probe.mjs'
import {play,saveRaw,oracle,one,mirror,ball,player,command,boot,rng} from './controls.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import assert from 'node:assert/strict'
const [,,label,from,to,...names]=process.argv
const api=await load(names)
const {GRAVITY}=await import(url('src/physics/types.ts'))
const rows=[],details=[]
function experiment(name,seed,sign,reverse,mode){
 const info=api.info[name],r=rng(seed)
 const transfer=mode==='transfer',landing=mode==='landing',ring=mode==='rim',release=mode==='release'
 const retreat=(.032+.023*r()),depart=.22+.52*r(),hit=.3+1.4*r()
 const offset=BR-retreat*depart
 const initial=landing?ball(0,0,H+.004,0,0,-hit):ring?ball(0,0,H-.006,0,0,-hit):ball(0,0,H)
 const ringOffset=BR+.048+.015*r()
 const overlap=.005+.006*r()
 const a=transfer?[boot(-offset*sign),boot((BR+overlap)*sign)]:[boot(-(ring?ringOffset:offset)*sign)]
 const end=k=>transfer?[boot(-(offset+retreat*k)*sign),boot((BR+overlap-retreat*k)*sign)]:
   [boot(-((ring?ringOffset:offset)+retreat*(release?k:Math.max(0,k-32)))*sign)]
 const sorted=feet=>reverse?[...feet].reverse():feet
 const ps=sorted(a.map((b,i)=>player(i?-sign:sign,i))),spent=new Set(),ankles=new Map(),m=trialMeter(16)
 let start=sorted(a),q=initial,carry,first,lastUnder,retained=0,err,original
 const count=transfer||release?1:46
 for(let k=0;k<count;k++){
   const dest=sorted(end(k+1))
   info.recover(ankles,dest,q,start)
   try{
     const {out,tr}=play(info,[q,ps,ps.map(p=>command(p)),{start,end:dest,spent,ankles},0],k,m)
     info.yieldToBall(ankles,dest,out.ball);tr.retained(out.ball,dest,ankles)
     q=out.ball;start=dest
     if(!k)first=q
     if(k===31)carry=q
     if(k===32)lastUnder=q
     retained=Math.max(retained,ankles.size)
   }catch(e){err=e.message;break}
 }
 const s=m.summary()
 const overlapTime=transfer?overlap/retreat:null
 const full=transfer&&overlapTime<depart
 const releaseError=release?Math.abs(first.velocity.z+GRAVITY*(1-depart)*DT):null
 const held=landing?Math.abs(carry.position.z-H)<1e-9&&Math.abs(carry.velocity.z)<1e-9:null
 const firstReal=ring?oracle(initial,a[0],a[0],256):null
 const min=transfer?Math.min(...start.map(b=>sample(q.position,b).gap)):null
 const row={name,seed,sign,reverse,mode,retreat,offset,depart,overlapTime,full,held,min,first,carry,lastUnder,q,
    landing,releaseError,wrongRelease:release&&releaseError>1e-8,unsupported:full&&(Math.abs(q.position.z-H)>1e-9||q.velocity.z!==0),
    missedRing:ring&&firstReal.hit&&!m.groups.some(g=>g.step===0),ringEarly:ring&&s.highEarly,retained,err,...s}
 rows.push(row)
 details.push({row,groups:m.groups,steps:m.steps,ref:firstReal,paths:m.segments.map(t=>[t.step,t.lo,t.hi,t.sweeps.map(b=>[b.id,b.best.g,b.first,b.closing])])})
}
for(const name of names){
 for(let s=+from;s<=+to;s++)for(const sign of [-1,1]){
  for(const mode of ['landing','release','rim','transfer'])experiment(name,s,sign,false,mode)
  experiment(name,s,sign,true,'transfer')
 }
 const pick=k=>rows.filter(t=>t.name===name&&t.mode===k)
 console.log(name,'drops/settled/unreleased/early',pick('landing').length,pick('landing').filter(t=>t.held).length,pick('landing').filter(t=>t.held&&t.q.position.z>=H).length,pick('landing').filter(t=>t.early).length,
 'release-errors',pick('release').filter(t=>t.wrongRelease).length,'rim-misses',pick('rim').filter(t=>t.missedRing).length,'rim-early',pick('rim').filter(t=>t.ringEarly).length,'overlap/fails',pick('transfer').filter(t=>t.full).length,pick('transfer').filter(t=>t.unsupported).length,'worst',Math.min(...pick('transfer').filter(t=>t.full).map(t=>t.min)),'guards',rows.filter(t=>t.name===name&&t.err).length)
}
save(label+'-support-summary.json',rows);saveRaw(label+'-support-raw',details)
