import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const { E, P } = process.env
const root=P+'/timing/', pre=process.argv.includes('--pre')
const load=path=>JSON.parse(readFileSync(path,'utf8'))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const digest=v=>hash(JSON.stringify(v))
const archive=key=>gunzipSync(readFileSync(root+'frozen/'+key+'.jsonl.gz')).toString().trim().split('\n').map(line=>JSON.parse(line))
const get=rel=>import(pathToFileURL(resolve('research/phase1/',rel)))
const {run}=await get('timing/trial.mjs')
const {trajectory}=await get('timing/export.mjs')
const {files}=load(root+'freeze.json')
for (const [path,sha] of Object.entries(files)) if(pre || !['research/phase1/feet/feet.mjs','research/phase1/feet/measure.mjs','research/phase1/feet/rig.mjs','research/phase1/timing/trial.mjs'].includes(path)) assert.equal(hash(readFileSync(path)),sha,path)
console.log('verified frozen files',Object.keys(files).length-(pre?0:4))
const rows=Object.fromEntries(['controls','validation','final','broad'].map(g=>[g,archive(g)]))
const segments=[...archive('segments'),...archive('edge-segments')]
const raw=[], stats=[]
for(const saved of segments){
  const row=rows[saved.group].find(r=>r.key===saved.key && r.side===saved.side)
  const now=trajectory(row,saved.arm)
  assert.equal(digest(now),digest(saved),saved.key+' '+saved.side)
  for(const [i,h] of now.impacts.entries()){
    const [a,b]=[h.k,h.k+1].map(k=>now.frames[k].boots[now.order.indexOf(h.side)][h.part])
    const d=['x','y','z'].map(c=>h.incident.position[c]+(c==='z'?.11:0)-(a[c]+h.fraction*(b[c]-a[c])))
    for(const c of ['x','y','z']) assert.equal(h.velocity[c],(b[c]-a[c])/(1/120))
    const gapMm=1000*(Math.hypot(...d)-.165)
    assert.ok(Math.abs(gapMm-h.gap*1000)<1e-9)
    raw.push({key:now.key,side:now.side,arm:now.arm,i,time:h.time,gapMm})
  }
}
const independent=load(P+'/receipts/strike-audit-v1.json')
assert.equal(raw.length,independent.impacts)
assert.equal(raw.filter(r=>Math.abs(r.gapMm)>2).length,independent.over2mm.length)
console.log('archived paths',segments.length,'impulses',raw.length,'later',raw.filter(r=>r.i).length,'over 2mm',raw.filter(r=>Math.abs(r.gapMm)>2).length,'worst',raw.reduce((a,b)=>a.gapMm<b.gapMm?a:b))
for (const key of ['reference','wide','lateBoth',9867866,9867857]) for (const row of rows[typeof key==='string'?'controls':'broad'].filter(r=>r.key===key)) {
  const rec=run(row.input,'chosen')
  assert.deepEqual(rec.decisions,row.decisions)
  const info={key,side:row.side,choice:rec.exit.choice,tick:rec.exit.tick,hits:rec.trial.hits.length,first:rec.trial.hits[0]?.time??null,full:digest(rec),frames:digest(rec.trial.frames)}
  stats.push(info)
  console.log(key,info.side,info.choice,info.tick,info.hits,info.first)
}
if(pre) writeFileSync(E+'/baseline.json',JSON.stringify(stats,null,2)+'\n',{flag:'wx'})
else assert.deepEqual(stats,load(E+'/baseline.json'))
