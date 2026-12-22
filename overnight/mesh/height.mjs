import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {reactive}=await import(new URL('branch.mjs',d))
const {redact}=await import(new URL('cuts.mjs',d))
const {sampler}=await import(new URL('../mesh/skin.mjs',d))
const {cover,scale}=await import(new URL('../mesh/cover.mjs',d))
const {pose,index}=sampler()
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const x=redact(t,examples(t)[0])
const {measurement}=await reactive(x,{read(s,a,b){
  const start=a.map((p,i)=>pose(p,b[i],s.lo))
  const end=a.map((p,i)=>pose(p,b[i],s.hi))
  let checks=0,close=[],clear=0
  for(let i=0;i<a.length;i++)for(let j=0;j<i;j++){
    checks++
    const p=[index,start[i],end[i],start[j],end[j]], v=cover(...p)
    if(v.clear)clear++
    if(v.by!=='box'|| v.gapUnits/scale<.3) {
      const pads=[0,.0005,.001,.002,.004,.008,.016,.032,.064].map(value=>[value,cover(...p,value).clear])
      close.push({ids:[x.ids[i],x.ids[j]],v,pads,boxes:p.slice(1).map(r=>r.box)})
    }
  }
  assert.equal(checks,231)
  this.v={k:s.k,lo:s.lo,hi:s.hi,checks,clear,scale,close}
  return true
},result(){return this.v}})
console.log(measurement.clear,measurement.close.map(r=>[r.ids,r.v.by,r.v.clear,r.v.gapUnits/scale,r.pads.filter(p=>p[1]).at(-1)]))
writeFileSync(process.env.M+'/height.json',JSON.stringify(measurement,null,2)+'\n',{flag:'wx'})
