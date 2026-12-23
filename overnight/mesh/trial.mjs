// First falsifier. Do whole-mesh support planes separate the warned pair?
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {dependencies}=await import(new URL('../transfer/dependencies.mjs',d))
const {actor,interpolate,Vector3}=await dependencies(async()=>({...await import(new URL('actor.mjs',d)),...await import('three')}))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const rig=actor(),{mesh}=rig
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const x=redact(t,examples(t)[0])
function pose(a,b,f) {
  const p=interpolate(a,b,f)
  rig.pose(p)
  const vertices=[],box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],v=new Vector3()
  for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
    const q=[v.x,v.z,v.y]
    vertices.push(q)
    for(let j=0;j<3;j++){box[j]=Math.min(box[j],q[j]);box[j+3]=Math.max(box[j+3],q[j])}
  }
  return {vertices,box}
}
function support(a,b,axis) {
  const one=p=>p[0]*axis[0]+p[1]*axis[1]
  let high=-Infinity,low=Infinity,i,j
  for(const m of a)for(let k=0;k<m.vertices.length;k++){
    const v=one(m.vertices[k]);if(v>high){high=v;i=[m.f,k,m.vertices[k]]}
  }
  for(const m of b)for(let k=0;k<m.vertices.length;k++){
    const v=one(m.vertices[k]);if(v<low){low=v;j=[m.f,k,m.vertices[k]]}
  }
  return {axis,high,low,i,j,gapMm:1000*(low-high)/Math.hypot(...axis)}
}
const {measurement}=await reactive(x,{read(s,a,b){
  const models=a.map((p,i)=>[s.lo,s.hi].map(f=>({f,...pose(p,b[i],f)})))
  let checks=0,overlap=[]
  for(let i=0;i<a.length;i++)for(let j=0;j<i;j++){
    checks++
    const h=models[i],r=models[j]
    if([0,1,2].some(d=>Math.min(...h.map(v=>v.box[d]))>Math.max(...r.map(v=>v.box[d+3]))+1e-8 ||
      Math.min(...r.map(v=>v.box[d]))>Math.max(...h.map(v=>v.box[d+3]))+1e-8))continue
    const directions=[]
    for(let n=-16;n<=16;n++)for(const m of [-16,16])directions.push([m,n],[n,m])
    const best=(u,v)=>directions.map(axis=>support(u,v,axis)).sort((m,n)=>n.gapMm-m.gapMm)[0]
    overlap.push({ids:[x.ids[i],x.ids[j]],release:best([h[0]],[r[0]]),swept:best(h,r)})
  }
  assert.equal(checks,231)
  this.v={k:s.k,lo:s.lo,hi:s.hi,checks,overlap,vertices:models[0][0].vertices.length,triangles:mesh.geometry.index.count/3}
  return true
},result(){return this.v}})
console.log(JSON.stringify(measurement))
writeFileSync(process.env.M+'/trial.json',JSON.stringify(measurement,null,2)+'\n',{flag:'wx'})
