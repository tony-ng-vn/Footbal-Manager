import assert from 'node:assert/strict'
import {version,base,model,ball,v,m,M,r,DT,scale,length,sub,sha,motion} from './lab.mjs'
import {D,isolated,traceData} from './trace.mjs'
const f=(x,y=0,swing=0,dx=0,dy=0,facing=0,id='A')=>({x,y,swing,dx,dy,facing,id})
const hit=f(-D,0,3),tangent=f(0,D,0,0,0,-Math.PI/2,'B'),wall=f(D,0,0,0,0,Math.PI,'B')
const pair=[f(-D,0,0,10),{...wall,dx:-10}]
const x=15.8399,y=2.05
const pins=[.7,-.7].map((a,i)=>f(x-.216*Math.cos(a),y-.216*Math.sin(a),0,(i?.75:3)*Math.cos(a),(i?.75:3)*Math.sin(a),a,i?'B':'A'))
const cases={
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
function normalize(res,args,sign) {
  const b=structuredClone(res.result.ball)
  for(const a of Object.values(b)){a.x*=sign;a.y*=sign}
  const hits=res.result.contacts.map(c=>[args[1][c.index].id,c.kind,c.fraction,c.speed])
  const impulses=res.groups.flatMap(g=>g.loads.map(h=>[h.id,h.J.x*sign,h.J.y*sign,h.J.z]).sort())
  return {b,hits,impulses}
}
const rows={},records={},mismatches=[]
let n=0
for(const [key,[input,layout]] of Object.entries(cases)){
  let ref
  for(const sign of [1,-1])for(const reverse of [false,true]) {
    const args=setup(input,layout,sign,reverse)
    const a=isolated(args),b=normalize(a,args,sign)
    if(!ref){ref=b;records[key]=a}
    if(sha(ref)!==sha(b))mismatches.push({key,sign,reverse,ref,b})
    n++
  }
  const a=records[key],s=a.summary
  const q=rows[key]={v:a.groups[0]?.b.velocity,end:a.result.ball.velocity,spin:a.result.ball.spin,raw:s.all.raw,
    instants:s.all.instants,passive:s.all.passive,repeats:s.all.passiveRepeats100ms,zero:s.zeroPassive,spent:a.spent.length,
    frame:s.postHits,wall:a.groups.filter(g=>g.frame).length,errors:s.errors,loads:a.groups.map(g=>g.loads.map(h=>[h.id,h.Jn]))}
  console.error(key,'raw',q.raw,'zero',q.zero,'first',q.v&&[q.v.x,q.v.y].map(x=>x.toFixed(7)).join(','),'end',q.end.x.toFixed(7),q.end.y.toFixed(7),'wall',q.wall)
}
const loaded=traceData('burst-starts')
assert.equal(loaded.pin,base)
const saved=[]
for(const row of loaded.saved) {
  const args=structuredClone(row.inputs)
  args[3].spent=new Set(args[3].spent)
  args[3].ankles=new Map(args[3].ankles)
  for(let i=5;i<8;i++)if(args[i]===null)args[i]=undefined
  assert.equal(sha(args),row.inputHash)
  const a=isolated(args,row.step)
  const same=a.hash===row.results.stock.hash
  if(model==='stock')assert(same,'Stored baseline mismatch')
  saved.push({source:row.source,step:row.step,inputHash:row.inputHash,same,hash:a.hash,summary:a.summary,groups:a.groups})
  console.error(row.source,row.step,'stock identical',same,'raw',a.summary.all.raw,'prefix groups',a.groups.length,'gap',a.summary.crossings.map(h=>h.gap))
}
console.error('normalized exact mismatches',mismatches.length,'of',n)
const receipt={version,n,rows,saved,records,mismatches}
console.log(JSON.stringify(receipt))
assert.equal(mismatches.length,0)
for(const key of ['free','miss','separating'])assert.equal(rows[key].raw,0)
assert(rows.frame.wall&&rows.frame.frame&&rows.frame.end.y>0)
if(model!=='stock') {
  for(const key of ['solo','tangent','receding','wide']) {
    assert.equal(rows[key].raw,1)
    assert.equal(rows[key].spent,1)
    assert.deepEqual(rows[key].end,rows.solo.end)
    assert.deepEqual(rows[key].spin,rows.solo.spin)
  }
  for(const key of ['pinch','rolling','striking']) {
    assert.equal(rows[key].raw,2)
    assert(Math.abs(rows[key].v.y-10*m/(m+2*M))<2e-6)
    assert(rows[key].end.y>0)
  }
  for(const key of ['opposed','late'])assert.equal(rows[key].raw,2)
  for(const q of Object.values(rows))assert(Math.max(0,...Object.values(q.errors))<=1e-5)
}
