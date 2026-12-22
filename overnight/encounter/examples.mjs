// Illustrative held-out paths, selected after tabulation. No extra draw.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { gunzipSync,gzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { join,resolve } from 'node:path'
const { E,R }=process.env
const use=name=>import(pathToFileURL(resolve(R,name+'.mjs')))
const { scenario,capture }=await use('export')
const { references,checkArchive }=await use('references')
const { fingerprint }=await use('checks')
const { limbScreen }=await use('limbs')
const screen=limbScreen()
const table={}, lines=[], refs={}
const residual=process.argv.includes('--residual')
const selections=residual ? [
  ['broad',9868816,'Right','solo aloneB stride active fixed outward'],
  ['broad',9868816,'Left','active fixed outward'],
] : [
  ['validation',9868500,'Right','active fixed'],
  ['validation',9868503,'Right','solo aloneB stride active opposite late'],
  ['validation',9868503,'Left','active stride'],
  ['validation',9868508,'Right','fixed'],
  ['return',9868602,'Right','active lag'],
  ['open',9868706,'Right','active stride aloneB'],
]
for (const [group,key,side,names] of selections) {
 const rows=gunzipSync(readFileSync(join(E,'frozen',group+'.jsonl.gz'))).toString().trim().split('\n').map(s=>JSON.parse(s))
 const row=rows.find(q=>q.key===key && q.side===side)
 for(const arm of names.split(' ')) {
   const v=row[arm], name=[key,side,arm].join('-')
   const r=scenario(String(key),side,arm,screen)
   if (v.hash) assert.equal(fingerprint(r),v.hash)
   const clip=JSON.parse(JSON.stringify(capture(name,r,screen)))
   for(const k of Object.keys(clip.measure)) {
     if (['clearance','longer'].includes(k)) continue
     assert.deepEqual(clip.measure[k],v[k],name+' '+k)
   }
   clip.measure=v
   checkArchive(clip)
   lines.push(JSON.stringify(clip))
   const times=[...new Set([0,...clip.hits.map(h=>h.time),clip.credibleUntil,clip.duration])].sort((a,b)=>a-b)
   refs[name]=references(clip,times)
   const who=p=>p && [p.status,p.tick,Number(p.minMm.toFixed(3)),p.credit,p.long]
   table[name]={group,seq:v.seq,A:who(v.A),B:who(v.B),times:clip.hits.map(h=>h.time),clean:v.clean,
     stop:v.stop,invalid:v.invalid,opportunity:v.opportunity,clearance:v.clearance}
   console.log(name,JSON.stringify(table[name]))
 }
}
const prefix=residual?'residual-9868816':'held-out'
for (const [file,data] of [[prefix+'.jsonl.gz',gzipSync(lines.join('\n')+'\n')],
 [prefix+'-index.json',JSON.stringify(table,null,2)+'\n'],[prefix+'-poses.json',JSON.stringify(refs)+'\n']])
 writeFileSync(join(E,'replay',file),data)
