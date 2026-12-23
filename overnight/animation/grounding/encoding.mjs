import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { reference,match } from './src/eleven/match.ts'
import { record, Archive } from './src/eleven/recording.ts'
const results=[]
for(const seed of [83167,2201]){
  const fixture=reference(seed)
  const a=new Archive()
  for(const packet of record(fixture,200)){
    a.append(packet)
    if(a.end===399)break
  }
  const bytes=[], flags=[], code=new Set()
  let mismatches=0
  for(const {frame} of match(fixture,{seconds:19.95})){
    const row=a.frame(frame.tick)
    for(const [i,p] of frame.intents.entries()){
      const label=p.swing>0?'swing':p.action
      const use=p.swing>0||['press','cover','receive'].includes(p.action)
      if(row.cues?.[i]!==undefined) assert.equal(row.cues[i],label)
      else assert.equal(row.preparing[i],use)
      code.add(label)
      bytes.push(label)
      flags.push(+use)
      if(!use&&['swing','cover','press','receive'].includes(label))mismatches++
    }
  }
  const mask=new Uint8Array(Math.ceil(flags.length/8))
  flags.forEach((v,k)=>mask[k>>>3]|=v<<(k&7))
  for(const [k,v] of flags.entries())assert.equal(v,(mask[k>>>3]>>>(k&7))&1)
  const original=!!a.packets[0].cues
  const actual=Buffer.concat(a.packets.map(p=>Buffer.from(p.cues??p.preparing)))
  if(!original)assert.deepEqual(actual,Buffer.from(mask))
  results.push({seed,original,labels:[...code],ready:flags.reduce((n,x)=>n+x,0),exact:flags.length,mismatches,
    bytes:actual.length,oneBit:mask.length,bitsHash:createHash('sha256').update(mask).digest('hex')})
}
console.log(JSON.stringify(results,null,2))
