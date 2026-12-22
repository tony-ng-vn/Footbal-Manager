import {direct,version,ball,foot,v,r,m,M,scale,audit,material} from './lab.mjs'
const {coupled}=await direct()
const opposing=(powered,speed=10)=>[1,-1].map((s,i)=>foot(i,v(s),v(s*speed),powered))
const pair=opposing(true),passive=opposing(false)
const launch=foot(0,v(1),v(3),true)
const wall=foot(1,v(-1),v()),tangent=foot(1,v(0,-1),v())
const fixed=[v(-1)]
const cases={
  passive:[ball(v(0,10)),passive],powered:[ball(v(0,10)),pair],
  mixed:[ball(v(0,10)),[pair[0],passive[1]]],
  sliding:[ball(v(0,80)),passive],limited:[ball(v(0,12)),passive],
  solo:[ball(),[launch]],tangent:[ball(),[launch,tangent]],
  receding:[ball(),[launch,{...wall,foot:v(6)}]],opposed:[ball(),[launch,wall]],
  late:[ball(),[launch,{...wall,foot:v(3.8)}]],
  spin:[ball(v(0,1),v(0,0,1/r)),[launch,foot(1,v(0,1),v())]],
  unloaded:[ball(),[wall,tangent]],negative:[ball(),opposing(false,-5)],
  tiny:[ball(),opposing(false,1e-10)],rolled:[ball(v(0,10),v(-10/r)),passive],
  incoming:[ball(v(10)),opposing(true,0)],trapped:[ball(v(10)),opposing(false,0)],
  rigid:[ball(),[{...launch,strike:false}],fixed],rigidSpin:[ball(v(),v(0,0,20)),[{...launch,strike:false}],fixed],
  outgoing:[ball(v(2)),[launch],[v(1)]],
  three:[ball(v(.6,-.3),v(3,6,0)),[[1,0,2.7],[-.8,.6,2.1],[-.6,-.8,3.3]].map(([x,y,s],i)=>foot(i,v(x,y),v(s*x,s*y)))]
}
const rows={}
for(const [name,[b,cs,walls=[]]] of Object.entries(cases)) {
  const out=coupled(b,cs,walls)
  const data=audit(b,cs,out,walls)
  rows[name]=data
  const {velocity:u}=out.ball
  const E=data.errors
  console.error(name,'v',...Object.values(u).map(x=>+x.toFixed(9)),'K',+data.dK.toFixed(7),'N',...data.loads.map(p=>+p.Jn.toFixed(7)),'close',+E.closing.toFixed(7),'fric',+E.friction.toFixed(7))
}
console.log(JSON.stringify({version,rows},null,2))
