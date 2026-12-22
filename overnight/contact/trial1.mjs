// Development on saved incident states only. A two-stage Newton velocity target.
// Do not use an archived post-contact ball to choose a reaction.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const load=file=>JSON.parse(readFileSync(process.env.P+'/receipts/'+file+'.json'))
const reference=load('floor-reference'), records=load('floor-probe').rows
const M=2.5,m=.43,R=.11,I=2/3*m*R**2
const v=a=>[a.x,a.y,a.z], zero=[0,0,0], up=[0,0,1]
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), len=a=>Math.hypot(...a)
const add=(a,b,f=1)=>a.map((x,i)=>x+f*b[i]), mul=(a,f)=>a.map(x=>x*f)
const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3])
function twoStages({c,pos,id},boot=.45,ground=.55,reverse=false) {
  const d=add(add(v(c.incident.position),up,R),pos,-1), n=mul(d,1/len(d)), u=v(c.velocity)
  let b=v(c.incident.velocity),w=v(c.incident.spin),f=u
  const shoe={n,arm:mul(n,-R),mu:boot,inv:1/m+1/M}, floor={n:up,arm:mul(up,-R),mu:ground,inv:1/m}
  const surfaces=reverse?[floor,shoe]:[shoe,floor]
  const slip=a=>add(add(b,cross(w,a.arm)),a===shoe?f:zero,-1)
  const energy=()=>.5*(m*dot(b,b)+I*dot(w,w)+M*dot(f,f))
  const start=energy(),closing=-dot(slip(shoe),n)
  function phase(speed) {
    for (const p of surfaces) Object.assign(p,{before:slip(p),j:zero})
    const entry=energy()
    let i=0
    for (;i<256;i++) {
      let change=0
      for (const p of surfaces) {
        const s=slip(p), old=dot(p.n,p.j), vn=dot(s,p.n)
        const normal=Math.max(0,old+((p===shoe?speed:0)-vn)/p.inv)
        let jt=add(add(p.j,p.n,-old),add(s,p.n,-vn),-1/(p.inv+R**2/I))
        const end=add(mul(p.n,normal),jt,Math.min(1,p.mu*normal/(len(jt)||1)))
        const delta=add(end,p.j,-1)
        change=Math.max(change,len(delta))
        p.j=end
        b=add(b,delta,1/m)
        w=add(w,cross(p.arm,delta),1/I)
        if (p===shoe) f=add(f,delta,-1/M)
      }
      if(change<1e-13)break
    }
    const parts=[shoe,floor].map(p=>{
      const after=slip(p), normal=dot(p.n,p.j)
      const avg=mul(add(p.before,after),.5)
      return {j:p.j,normal,after:dot(after,p.n),work:dot(avg,p.j),tangent:dot(add(p.j,p.n,-normal),avg)}
    })
    return {parts,iterations:i+1,delta:energy()-entry,residual:energy()-entry-parts[0].work-parts[1].work}
  }
  const compression=phase(0), release=phase(.65*closing)
  const free=dot(add(b,f,-1),n), driven=dot(add(b,u,-1),n), work=energy()-start
  const motor=.5*M*(dot(u,u)-dot(f,f))
  return {id,b,w,f,closing,n,compression,release,free,driven,work,motor,
    cumulativeTangent:[0,1].map(i=>compression.parts[i].tangent+release.parts[i].tangent)}
}
const rows=records.map(row=>twoStages(row))
const errors=records.map((r,i)=>{
  const rev=twoStages(r,.45,.55,true), q=twoStages(r,0,0), ref=reference.cases[i]
  assert.deepEqual(q.id,ref.id)
  return {mirror:len(add(rows[i].b,rev.b,-1)),ideal:Math.max(len(add(q.b,ref.ball,-1)),len(add(q.f,ref.shoe,-1)),Math.abs(q.work-ref.work))}
})
const max=f=>Math.max(...rows.map(f))
console.log('archive',rows.length,'free closing',rows.filter(x=>x.free<0).length,'driven closing',rows.filter(x=>x.driven<0).length,'work gains',rows.filter(x=>x.work>1e-8).length,'positive tangent per phase',rows.filter(x=>[x.compression,x.release].some(y=>y.parts.some(z=>z.tangent>1e-8))).length)
console.log('energy error',max(x=>Math.max(Math.abs(x.compression.residual),Math.abs(x.release.residual))),'iterations',max(x=>Math.max(x.compression.iterations,x.release.iterations)),'order',Math.max(...errors.map(x=>x.mirror)),'friction free',Math.max(...errors.map(x=>x.ideal)))
for (const x of rows) if(x.id[4]==='Left' && (x.compression.parts[1].normal>0 || x.id[2]===9867859))
  console.log(x.id.slice(2).join('/'), ...[x.n[2],x.free,x.driven,x.b[0],x.work,x.motor,x.compression.parts[0].normal,x.release.parts[0].normal,x.compression.parts[1].normal,x.release.parts[1].normal,...x.cumulativeTangent].map(n=>+n.toFixed(6)))
if(process.argv[2]) writeFileSync(process.argv[2],JSON.stringify({rows,errors})+'\n',{flag:'wx'})
