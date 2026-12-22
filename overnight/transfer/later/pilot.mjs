import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {opening}=await import(new URL('pass.mjs',d))
const {readArchive,hash}=await import(new URL('../transfer/observe.mjs',d))
const original=JSON.parse(readFileSync(process.env.O+'/results/original.json'))
const prior=original.cases.find(r=>r.setup.seed===83167)
const r=await opening(83167,'base',{archive:readArchive(process.env.O+'/original.json.gz'),prior})
for (const p of r.passes)
  console.log(p.release,p.stock,p.marker?.outcome,p.surface?.outcome,p.surface?.deltaMs,p.strict,p.surface?.pair?.parts)
console.log('Hash',hash(r))
writeFileSync(process.env.D+'/results/pilot.json.gz',gzipSync(JSON.stringify(r)+'\n'),{flag:'wx'})
