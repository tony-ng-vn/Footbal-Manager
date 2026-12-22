// Store only changed metadata for replay version one and prove it can be
// recovered byte for byte from the final, expanded data.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync,renameSync,rmdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync,gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const E=process.env.E
const old=join(E,'replay'), newer=join(E,'replay-next')
const file='clips.jsonl.gz'
const hash=b=>createHash('sha256').update(b).digest('hex')
const get=(dir,f)=>readFileSync(join(dir,f))
const read=dir=>gunzipSync(get(dir,file)).toString().trim().split('\n').map(s=>JSON.parse(s))
const was=read(old), now=read(newer)
const v1={sha:hash(get(old,file)),measure:was.map(v=>[v.name,v.measure]),other:{}}
const build=(dir,m)=>gzipSync(m.measure.map(([name,measure])=>{
  const record=dir.find(v=>v.name===name)
  return JSON.stringify({...record,measure})
}).join('\n')+'\n')
for(const f of ['clips.json','tiny.json','reference.json']) v1.other[f]=get(old,f).toString()
const saved=join(E,'replay-v1.json.gz')
assert.equal(hash(build(now,v1)),v1.sha)
writeFileSync(saved,gzipSync(JSON.stringify(v1)),{flag:'wx'})
const restored=JSON.parse(gunzipSync(readFileSync(saved)))
assert.equal(hash(build(now,restored)),v1.sha)
for(const [f,bytes] of Object.entries(restored.other)) assert.equal(bytes,get(old,f).toString())
for(const f of [...Object.keys(v1.other),file]) renameSync(join(newer,f),join(old,f))
rmdirSync(newer)
console.log(was.length,now.length,'all old paths retained byte-identical with v1 measure',v1.sha,'new',hash(get(old,file)))
