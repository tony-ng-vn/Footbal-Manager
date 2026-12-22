import assert from 'node:assert/strict'
import {version,base,model,ball,v,m,M,r,DT,scale,length,sub,sha,motion} from '../lab.mjs'
import {D,isolated,traceData} from './trace.mjs'
export const f=(x,y=0,swing=0,dx=0,dy=0,facing=0,id='A')=>({x,y,swing,dx,dy,facing,id})
const hit=f(-D,0,3),tangent=f(0,D,0,0,0,-Math.PI/2,'B'),wall=f(D,0,0,0,0,Math.PI,'B')
const pair=[f(-D,0,0,10),{...wall,dx:-10}]
const x=15.8399,y=2.05
const pins=[.7,-.7].map((a,i)=>f(x-.216*Math.cos(a),y-.216*Math.sin(a),0,(i?.75:3)*Math.cos(a),(i?.75:3)*Math.sin(a),a,i?'B':'A'))
export const cases={
  solo:[ball(),[hit]],tangent:[ball(),[hit,tangent]],receding:[ball(),[hit,{...wall,dx:6}]],
  opposed:[ball(),[hit,wall]],late:[ball(),[hit,{...wall,dx:3.8}]],wide:[ball(),[hit,{...wall,x:D+.001,dx:6}]],
  free:[ball(),[wall,tangent]],miss:[ball(v(0,1)),[f(-D-.001)]],
  separating:[ball(),[f(-D,0,0,-3),{...wall,dx:6}]],
  pinch:[ball(v(0,10)),pair],rolling:[ball(v(0,10),v(-10/r)),pair],
  striking:[ball(v(0,10)),[f(-D,0,10),{...wall,swing:10}]],
  offset:[ball(v(.6,-.3),v(3,6,0)),[[1,0,2.7],[-.8,.6,2.1],[-.6,-.8,3.3]].map(([x,y,s],i)=>
    f(-x*(D-1e-12),-y*(D-1e-12),0,s*x,s*y,Math.atan2(y,x),String(i)))],
  lateral:[ball(v(3)),[f(0,-D,0,0,4,Math.PI/2),f(0,D,0,0,-4,-Math.PI/2,'B')]],
  frame:[{...ball(v(2.5)),position:v(x,y)},pins],
  staggered:[ball(),[hit,{...wall,x:D+.001}]],
}
export function setup(input,layout,sign,reverse) {
  const list=reverse?[...layout].reverse():layout
  const players=list.map(p=>({id:p.id,x:sign*p.x,y:sign*p.y,team:p.id==='A'?0:1,facing:p.facing+(sign<0?Math.PI:0),
    number:8,keeper:false,vx:sign*p.dx,vy:sign*p.dy}))
  const intents=players.map((p,i)=>({facing:p.facing,target:p,action:list[i].swing?'pass':'hold',swing:list[i].swing,reason:'probe'}))
  const feet=t=>list.map(p=>({x:(p.x+t*p.dx)*sign,y:(p.y+t*p.dy)*sign,swing:p.swing,plant:1,phase:0}))
  const q=structuredClone(input)
  for(const a of Object.values(q)){a.x*=sign;a.y*=sign}
  return [q,players,intents,{start:feet(0),end:feet(DT),spent:new Set()},0]
}
export function normalize(res,args,sign) {
  const b=structuredClone(res.result.ball)
  for(const a of Object.values(b)){a.x*=sign;a.y*=sign}
  const hits=res.result.contacts.map(c=>[args[1][c.index].id,c.kind,c.fraction,c.speed])
  const impulses=res.groups.flatMap(g=>g.loads.map(h=>[h.id,h.J.x*sign,h.J.y*sign,h.J.z]).sort())
  return {b,hits,impulses}
}
