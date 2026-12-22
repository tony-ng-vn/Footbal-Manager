import {v,DT,at,dot,minus,scale,mag,vecAt,D,BR,H,RADIUS as R,load,digest,save} from './probe.mjs'
import {sample,flight} from './reference.mjs'
import {saveRaw,mirror,one,ball,boot,rng,oracle} from './controls.mjs'
import assert from 'node:assert/strict'
const [,,label,from,to,...names]=process.argv
const api=await load(names)
const rows=[],bad=[],families={}
const kinds=['cap','ring','grazing','seam','high','depart','dip','arc','side','land','horizontal','moving','stop']
function input(seed) {
 const r=rng(seed),family=kinds[seed%kinds.length]
 const vz=.3+2*r(),omega=120*r()-60,x=r(),y=r(),z=r(),vx=2+21*r()
 let q,b=boot(),a=boot()
 switch(family) {
 case 'cap':q=ball(.096*x,0,H+vz*DT*(.05+1.25*y),-x,-.1,-vz,0,omega);b.swing=6;break
 case 'ring':case 'moving':{
   const angle=.035+1.49*x,extra=(.04+1.4*y)*DT*vz
   const xr=BR+Math.cos(angle)*(R+extra),h=H-R+Math.sin(angle)*(R+extra)
   const u=family==='moving'?(z-.5)*6:0
   q=ball(xr,0,h,u+(z-.5)*1.1,omega/30,-vz,omega*.15,omega,5)
   b=boot(u*DT,(y-.5)*DT)
   break
 }
 case 'grazing':{
   const h=.025+.088*x,s=24+12*z
   const lateral=BR+Math.sqrt(R**2-(h+R-H)**2)+(y-.5)*.005
   q=ball(s*DT*.47,lateral,h,-s,0,-.15,0,omega*.4,omega);break
 }
 case 'seam':q=ball(D+vx*DT*(.04+1.22*x),.01*y,H-R+.004*(z-.3),-vx,0,-.4*y,omega,0,-omega*.5);break
 case 'high':q=ball(.1,.18*y,.16+.8*z,-vx,0,-vz,omega,0,-omega);b.swing=10;break
 case 'depart':{
   const a=.001+1.52*x,d=R-.0015*y
   q=ball(BR+Math.cos(a)*d,0,H-R+Math.sin(a)*d,1.3*Math.cos(a),0,1.3*Math.sin(a),0,omega)
   b.swing=9;break
 }
 case 'dip':q=ball(.14,.08*x,H+.000025+.0001*y,-35,0,-.035,0,120);break
 case 'arc':q=ball(BR+.6*R,0,H-.2*R,0,0,.009+.041*y);break
 case 'side':q=ball(D+vx*DT*(.08+1.12*x),0,.007,-vx,0,-.1-.55*z,0,omega,3);break
 case 'land':q=ball(D+vx*DT*(.3+.9*x),0,.001+.005*z,-vx,0,-vz,0,omega,3);break
 case 'horizontal':q=ball(D+vx*DT*(.02+1.3*x),0,0,-vx,0,0,0,omega,3);break
 case 'stop':q=ball(D-.0015*x,0,0,.4+y,0,0,0,0,omega);b.swing=6;break
 }
 return {q,a,b,family}
}
const score=()=>({n:0,hit:0,touch:0,strike:0,false:0,miss:0,early:0,late:0,wrongNormal:0,pulls:0,spent:0,verify:0,maxGap:0,maxExcess:0,arcErr:0,timing:0,open:0,unchanged:0})
for(let seed=+from;seed<=+to;seed++)for(const sign of [-1,1]){
 const {a,b:dest,q:raw,family:k}=input(seed),b={...dest,x:dest.x*sign,y:dest.y*sign},q=mirror(raw,sign)
 const {ref,speed,opening,hit}=oracle(q,a,b,128)
 const flat=flight(q,a,b,0,1,at,'flat',40)
 const results={}
 const s=families[k]??=Object.fromEntries(names.map(n=>[n,score()]))
 for(const n of names){
   const m=s[n],r=results[n]=one(api.info[n],q,a,b,sign),h=r.groups[0]?.loads[0]
   m.n++;if(hit)m.hit++;if(r.spent)m.spent++
   if(h)m[h.kind]++
   if(!!h!==hit){m[h?'false':'miss']++;bad.push({seed,sign,k,n,hit,u:ref.first,g:ref.best.g,got:h?.u})}
   if(h){
     if(h.gap>1e-6)m.early++
     if(h.gap< -1e-6)m.late++
     if(h.actual<=0)m.pulls++
     if(h.normalError>1e-5)m.wrongNormal++
     if(!r.verify.ok||r.verify.dv>1e-5||r.verify.ds>1e-4||r.verify.pos>1e-10)m.verify++
     if(hit){m.timing=Math.max(m.timing,Math.abs(h.u-ref.first)*DT);if(Math.abs(h.u-ref.first)*DT>1e-8)m.arcErr++}
     m.maxGap=Math.max(m.maxGap,h.gap);m.maxExcess=Math.max(m.maxExcess,r.groups[0].excess)
   }
   if(opening>0)m.open++
   if(n!==names[0]&&digest(r)===digest(results[names[0]]))m.unchanged++
 }
 rows.push({seed,sign,k,q,a,b,hit,ref,opening,flat:{u:flat.first,g:flat.best.g},results})
}
saveRaw(label+'-air',rows)
save(label+'-air-summary.json',{families,bad})
for(const [k,s] of Object.entries(families))console.log(k,...names.map(n=>{const m=s[n];return [m.hit,m.touch+m.strike,m.false,m.miss,m.early,m.late,m.pulls,m.verify,m.arcErr].join('/')}))
