// Post-freeze exception witnesses. Identifiers index completed records only.
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
const dir=pathToFileURL(process.cwd()+'/research/phase1/timing/')
const { readGroup }=await import(new URL('gate.mjs',dir))
const { trajectory }=await import(new URL('export.mjs',dir))
const out=process.env.O+'/frozen'
const examples=[['controls','near','fixed'],['final',9867500,'chosen'],['broad',9867800,'chosen'],
  ['broad',9867857,'chosen'],['broad',9867859,'chosen'],['broad',9867866,'chosen']]
const segments=[], index=[]
for(const [group,key,arm] of examples){
  const {rows}=readGroup(out,group)
  for(const row of rows.filter(r=>r.key===key)){
    const t=trajectory(row,arm)
    segments.push(t)
    index.push({group,key,arm,side:t.side,result:row[arm].result,frames:t.frames.length,impacts:t.impacts.length})
  }
}
writeFileSync(out+'/edge-segments.jsonl.gz',gzipSync(segments.map(x=>JSON.stringify(x)).join('\n')+'\n'))
writeFileSync(out+'/edge-segments.json',JSON.stringify({recordings:index.length,index},null,2)+'\n')
console.log(index.map(r=>r.key+'/'+r.side+' '+r.result+' '+r.impacts).join('\n'))
