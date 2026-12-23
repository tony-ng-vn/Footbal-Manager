import {from,physics,save} from './lib.mjs'
const {solver}=await from('contact/step')
const {turf}=await from('feet/feet')
const {add,scale,zero}=await from('contact/impulse')
const {DT}=await physics('types')
const {gap,piece,locate}=await from('contact/sweep')
const z=-.65,n={x:Math.sqrt(1-z*z),y:0,z},u=scale(n,.35)
const p=add({...zero,z:.11},n,-.165)
const path=t=>({x:0,y:0,boots:[{heel:{x:4,y:0,z:.055},toe:add(p,u,t)}]})
const marker={start:p,end:add(p,u,DT)}
const result=[]
for(const cut of [1,2,4,8,16,32,64]){
 const {interval,events}=solver(turf,cut),hits=[]
 const r=interval(0,{position:zero,velocity:zero,spin:zero},[{id:'p',a:path(0),b:path(DT)}],hits)
 result.push({cut,r,events,hits})
 console.log(cut,'stop',r.stop?.time*1e3,'ms',r.stop?.reason,'events',events.map(e=>[e.time*1e3,e.contacts[0].prescribed,e.fault]))
 if(cut===1 && events[0]?.outgoing) {
 const h=piece(events[0].outgoing,turf,DT)
 console.log('post',events[0].outgoing,'A',h.bound)
 for(let k=0;k<=16;k++) {
  const t=DT*k/16
  console.log('t',t*1e3,'gap um',gap(h.at(t),locate(marker,t))*1e6)
 }
 }
}
save(process.argv[2],result)
