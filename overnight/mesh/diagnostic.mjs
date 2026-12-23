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
const {record,hash}=await import(new URL('../transfer/observe.mjs',d))
const {select}=await import(new URL('../transfer/selection.mjs',d))
const file=process.argv[2]
const prior=JSON.parse(readFileSync(process.env.M+'/'+file+'.json'))
const {risk}=prior.strict
assert(risk && !risk.join && risk.why!=='root')
const t=prior.seed===2201?unpack(readFileSync(process.env.MESH_RECEIPT)):await record(prior.seed,prior.variant,34)
const query=t.seed===2201?examples(t)[['principal','negative','pressure'].indexOf(file)]:
  select(t).find(e=>['open','middle','closing'].includes(e.r.label)).q
const x=redact(t,query)
assert.equal(hash(x),prior.hash)
const pair=risk.ids.map(id=>x.ids.indexOf(id)),end=prior.conditional.end
const until=Math.min(6*(Math.floor(risk.k/6)+1),end.k+end.fraction)
let first
const samples=[]
const {audit}=await reactive(x,{read(s,a,b){
  if(s.k<risk.k || s.k===risk.k && s.hi<=risk.lower) return false
  assert(s.k+s.lo<until)
  const lo=s.k===risk.k?Math.max(s.lo,risk.lower):s.lo,hi=Math.min(s.hi,until-s.k)
  const probes=new Set([lo])
  if(s.k===risk.k && risk.upper>=lo && risk.upper<=hi) probes.add(risk.upper)
  probes.add((lo+hi)/2);probes.add(hi)
  for(const f of Array.from(probes).sort((a,b)=>a-b)) {
    const poses=pair.map(i=>interpolate(a[i],b[i],f))
    const hit=intersection(...poses)
    samples.push([s.k,f,!!hit])
    if(hit) {
      const ball=f===s.lo?s.start:f===s.hi?s.end:travel(s.start,(f-s.lo)/120)
      first={ids:risk.ids,k:s.k,f,time:(s.k+f)/120,hit,edge:face(hit.edgeFace),target:face(hit.intoFace),
        edgePlayer:risk.ids[hit.from],facePlayer:risk.ids[1-hit.from],ball,
        support:pair.map(i=>{
          const {striking:left,other:right}=support(a[i],b[i],0)
          return {id:x.ids[i],left,right}
        })}
      return true
    }
  }
  return s.k+hi>=until
},result(){}})
assert(samples.length>0 && samples.every(([k,f])=>k+f<=until && (k+f)/120>=risk.from))
assert(audit.lastStep<=Math.ceil(until)-1 && audit.maxError===0)
const out={file,hash:prior.hash,ids:risk.ids,until:until/120,samples,first,audit}
writeFileSync(process.env.M+'/'+file+'-diagnostic.json',JSON.stringify(out,null,2)+'\n',{flag:'wx'})
console.log(file,'samples',samples.length,'ceiling',until/120,'first',first?.time,'faces',
  first?.hit.edgeFace,first?.hit.intoFace,'materials',first?.edge.material,first?.target.material,audit)
