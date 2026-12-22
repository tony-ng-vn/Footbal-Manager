// The earlier all-pair scan identifies a challenging region. Only seek a
// positive intersection here. A negative ray does not clear any interval.
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {dependencies}=await import(new URL('../transfer/dependencies.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const {travel}=await import(new URL('../transfer/sweep.mjs',d))
const {support}=await import(new URL('markers.mjs',d))
const {intersection,actor,interpolate,slots}=await dependencies(async()=>({...await import(new URL('overlap.mjs',d)),
  ...await import(new URL('actor.mjs',d)),...await import(new URL('../../../src/body/surface.ts',d))}))
const {mesh}=actor(),g=mesh.geometry
function face(n) {
  const ids=Array.from(g.index.array.slice(3*n,3*n+3))
  return {face:n,ids,material:ids.map(i=>g.attributes.uv.getY(i)===.125?slots[Math.floor(8*g.attributes.uv.getX(i))]:'shirt'),
    joints:ids.map(i=>[0,1].map(j=>[mesh.skeleton.bones[g.attributes.skinIndex.getComponent(i,j)].name,
      g.attributes.skinWeight.getComponent(i,j)]).filter(v=>v[1]))}
}
const t=unpack(readFileSync(process.env.MESH_RECEIPT)),x=redact(t,examples(t)[0])
const saved=JSON.parse(readFileSync(process.env.M+'/columns.json'))
const {risk}=saved.strict
const pair=risk.ids.map(id=>x.ids.indexOf(id))
const samples=[]
let first
const {audit}=await reactive(x,{read(s,a,b) {
  if(s.k<risk.k) return false
  const until=saved.conditional.end
  if(s.k>until.k)return true
  const from=s.k===risk.k?risk.lower:s.lo
  const to=s.k===until.k?until.fraction:s.hi
  for(const f of [from,(from+to)/2,to]) {
    const p=pair.map(i=>interpolate(a[i],b[i],f))
    const hit=intersection(...p)
    samples.push([s.k,f,!!hit])
    if(hit) {
      const {edgeFace,intoFace}=hit
      const ball=travel(s.start,(f-s.lo)/120)
      first={ids:risk.ids,k:s.k,f,time:(s.k+f)/120,hit,edge:face(edgeFace),target:face(intoFace),
        edgePlayer:risk.ids[hit.from],facePlayer:risk.ids[1-hit.from],ball,
        roots:p.map(v=>[v.x,v.y,v.facing,v.phase]),support:pair.map(i=>support(a[i],b[i],0))}
      return true
    }
  }
  return s.k===until.k
},result(){}})
console.log('samples',samples.length,'first',first?.time,first?.edgePlayer,first?.edge.material,first?.facePlayer,first?.target.material,first?.hit)
writeFileSync(process.env.M+'/crossing.json',JSON.stringify({samples,first,audit},null,2)+'\n',{flag:'wx'})
