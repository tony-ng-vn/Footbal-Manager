import {v,DT,at,dot,minus,scale,mag,vecAt,D,BR,H,RADIUS as R,load,digest,save,url} from './probe.mjs'
import {sample,flight} from './reference.mjs'
import {saveRaw,mirror,one,ball,boot,rng,oracle} from './controls.mjs'
import assert from 'node:assert/strict'
const [,,label,from,to,...names]=process.argv
const {cos,sin}=await import(url('src/small-match/angles.ts'))
const api=await load(names)
const rows=[],families={},loss=[]
const kinds=['weak','incoming','standing','strong','overlap','faster','miss','diagonal','raised','passive','away']
function input(seed,k) {
 const r=rng(seed),x=r(),y=r(),z=r(),w=r(),s=.1+.55*x,v=s+.35+y*2,run=v+.3+z*3
 let a=boot(),b=boot(run*DT,0,s),q
 const gap=(run-v)*DT*(.1+.7*w)
 switch(k){
 case 'weak':q=ball(D+gap,0,0,v,0,0,0,x*30,40*y);break
 case 'incoming':q=ball(D+gap,0,0,-v,0,0,0,-x*40,4);break
 case 'standing':q=ball(D,0,0);b=boot(0,0,5);break
 case 'strong':q=ball(D+gap,0,0,v,0,0,0,x*20);b.swing=v+1.1;break
 case 'overlap':q=ball(D-.001*w,0,0,v);break
 case 'away':q=ball(D-.001*w,0,0,v+.7);b=boot(0,0,6);break
 case 'faster':q=ball(D+.001*w,0,0,run+.35);break
 case 'miss':q=ball(D+(run-v)*DT+.001,0,0,v);break
 case 'diagonal':{
    const t=.45*y,d=D+gap
    b.y=DT*(x-.5);q=ball(d*Math.cos(t),d*Math.sin(t),0,v,b.y/DT,0,0,30*x,60*y);break
 }
 case 'raised':q=ball(D+gap,0,.045,v,0,-.4);break
 case 'passive':q=ball(D+gap,0,0,v);b.swing=0;break
 }
 return {q,a,b}
}
for(let seed=+from;seed<=+to;seed++)for(const k of kinds)for(const sign of [-1,1]){
 const {a,b:dest,q:raw}=input(seed,k),b={...dest,x:dest.x*sign,y:dest.y*sign},q=mirror(raw,sign)
 const {ref,speed,opening,hit}=oracle(q,a,b,96)
 const actual=ref.first===null?null:at(q,ref.first*DT)
 const facing=sign===1?0:Math.PI,virtual=v(b.swing*cos(facing),b.swing*sin(facing))
 const powered=actual?dot(minus(virtual,actual.velocity),ref.firstSample.n):null
 const expected=k==='standing'?'strike':hit?(b.swing&&powered>=1e-6&&dot(v(cos(facing),sin(facing)),ref.firstSample.n)>=cos(.6)?'strike':'touch'):'none'
 const results={},s=families[k]??=Object.fromEntries(names.map(n=>[n,{n:0,touch:0,strike:0,none:0,wrong:0,early:0,spend:0,newEarly:0,newLate:0,changed:0,manual:0,maxDt:0,maxJ:0}]))
 for(const name of names){
   const m=s[name],r=results[name]=one(api.info[name],q,a,b,sign),h=r.groups[0]?.loads[0]
   const changed=digest(r)!==digest(results[names[0]])
   if(changed)m.changed++
   const got=h?.kind??'none'
   m.n++;m[got]++
   if(got!==expected){m.wrong++;loss.push({seed,sign,k,name,expected,got,opening,actual:ref.closing,virtual:powered,time:ref.first})}
   if(r.spent!==+(got==='strike'))m.spend++
   if(h){
     if(h.gap>1e-6){m.early++;if(changed)m.newEarly++}
     if(changed&&ref.first>0&&h.gap< -1e-6)m.newLate++
     if(!r.verify.ok||r.verify.dv>1e-5||r.verify.ds>1e-4||r.verify.pos>1e-10)m.manual++
     if(changed&&ref.first!==null)m.maxDt=Math.max(m.maxDt,Math.abs(h.u-ref.first)*DT)
     m.maxJ=Math.max(m.maxJ,h.size)
   }
 }
 rows.push({seed,sign,k,q,a,b,opening,ref,hit,expected,virtual,powered,results})
}
saveRaw(label+'-weak',rows);save(label+'-weak-summary.json',{families,loss})
for(const [k,s] of Object.entries(families))console.log(k,...names.map(n=>{const m=s[n];return [m.n,m.touch,m.strike,m.wrong,m.changed,m.newEarly,m.manual].join('/')}))
