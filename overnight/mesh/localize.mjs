import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {dependencies}=await import(new URL('../transfer/dependencies.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const {sampler}=await import(new URL('../mesh/skin.mjs',d))
const {firstRisk,scale}=await import(new URL('../mesh/cover.mjs',d))
const {intersection,actor,interpolate,Vector3}=await dependencies(async()=>({...await import(new URL('overlap.mjs',d)),
  ...await import(new URL('actor.mjs',d)),...await import('three')}))
const t=unpack(readFileSync(process.env.MESH_RECEIPT)),x=redact(t,examples(t)[0])
const {risk}=JSON.parse(readFileSync(process.env.M+'/columns.json')).strict
const ids=risk.ids.map(id=>x.ids.indexOf(id))
const {pose,index}=sampler({native:true})
const rig=actor(),v=new Vector3()
const rows=[]
const {audit}=await reactive(x,{read(s,a,b) {
  if(s.k<risk.k) return false
  assert.equal(s.k,risk.k)
  const cache=new Map()
  function read(f) {
    if(!cache.has(f)) cache.set(f,ids.map(i=>pose(a[i],b[i],f)))
    return cache.get(f)
  }
  function triangle(f,faces) {
    return ids.map((i,j)=>{
      rig.pose(interpolate(a[i],b[i],f))
      return Array.from(index.slice(3*faces[j],3*faces[j]+3),k=>{
        rig.mesh.getVertexPosition(k,v).applyMatrix4(rig.mesh.matrixWorld)
        return [v.x,v.z,v.y]
      })
    })
  }
  for(const parts of [1,2,4,8,16,32]) {
    const stats={}
    for(let k=0;k<parts;k++) {
      const lo=k/parts,hi=(k+1)/parts
      const l=read(lo),r=read(hi)
      const trial=firstRisk(index,l[0],r[0],l[1],r[1],0,stats)
      if(!trial) continue
      const from=lo+trial.lo/parts,to=lo+trial.hi/parts
      const pointAt=t=>triangle(t,trial.witness.faces)
      const poses=trial.witness?.faces?{l:pointAt(lo),r:pointAt(hi)}:undefined
      const fresh=intersection(...ids.map(i=>interpolate(a[i],b[i],to)))
      console.log(parts,from,to,(s.k+from)/120,trial.witness,!!fresh,stats)
      rows.push({parts,lo,hi,from,to,time:(s.k+from)/120,trial,poses,fresh,stats})
      break
    }
  }
  return true
},result(){}})
writeFileSync(process.env.M+'/localize.json',JSON.stringify({k:risk.k,ids:risk.ids,audit,rows},null,2)+'\n',{flag:'wx'})
