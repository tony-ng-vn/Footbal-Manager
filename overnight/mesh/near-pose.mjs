// Challenge a positive predicted by the 32-piece chord with a separately
// evaluated native pose. Stop on this step, before any subsequent command.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {dependencies}=await import(new URL('../transfer/dependencies.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const {travel}=await import(new URL('../transfer/sweep.mjs',d))
const {support}=await import(new URL('markers.mjs',d))
const {intersection,interpolate}=await dependencies(async()=>({...await import(new URL('overlap.mjs',d)),
  ...await import(new URL('actor.mjs',d))}))
const t=unpack(readFileSync(process.env.MESH_RECEIPT)),x=redact(t,examples(t)[0])
const load=name=>JSON.parse(readFileSync(process.env.M+'/'+name+'.json'))
const {ids,k,rows}=load('localize'),row=rows.find(r=>r.parts===32)
const ref=load('brackets').find(r=>r.parts===32)
const target=row.lo+ref.localFraction*(row.hi-row.lo)
assert.equal(ref.toSec,(target+k)/120)
const samples=[],pair=ids.map(id=>x.ids.indexOf(id))
let first
const {audit}=await reactive(x,{read(s,a,b) {
  if(s.k<k) return false
  assert.equal(s.k,k)
  for(const offsetUs of [0,0.5,1,4]) {
    const f=target+offsetUs*120/1e6
    assert(f>=s.lo && f<=s.hi)
    const posed=pair.map(i=>interpolate(a[i],b[i],f))
    const hit=intersection(...posed)
    samples.push({f,offsetUs,properCandidate:!!hit})
    if(!hit) continue
    first={k,f,time:(k+f)/120,ids,hit,edgePlayer:ids[hit.from],facePlayer:ids[1-hit.from],
      ball:travel(s.start,(f-s.lo)/120),support:pair.map(i=>{
        const {striking:left,other:right}=support(a[i],b[i],0)
        return {id:x.ids[i],left,right}
      })}
    break
  }
  return true
},result(){}})
const out={target,samples,first,audit}
writeFileSync(process.argv[2],JSON.stringify(out,null,2)+'\n',{flag:'wx'})
console.log('New pose probes',samples,'direct positive candidate',first?.time,first?.hit.edgeFace,first?.hit.intoFace,audit)
