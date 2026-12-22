import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const file = name => new URL(name, pathToFileURL(process.env.F + '/'))
const source = name => pathToFileURL(process.cwd()+'/research/phase1/feet/'+name+'.mjs')
const hash = b => createHash('sha256').update(b).digest('hex')
const digest = o => hash(JSON.stringify(o))
const read = name => readFileSync(file(name),'utf8')
let checked = 0
for (const row of read('frozen.sha256').trim().split('\n')) {
  const [expected,path] = row.split('  ')
  if (process.argv.includes('--after') && path.endsWith('/feet.mjs')) continue
  assert.equal(hash(readFileSync(path)),expected,path)
  checked++
}
console.log(process.version,checked,'original digests match')
const { stock } = await import(source('baseline'))
assert.equal(digest({stationary:stock(false),moving:stock(true)}),digest(JSON.parse(read('../baseline.json'))))
console.log('stock baseline matched')
const { pairs, selected } = await import(source('run'))
for (const group of ['dev','challenge','validation','fresh']) {
  const r = pairs(group,selected,true)
  const saved = JSON.parse(read(group+'.json'))
  assert.equal(digest(r),digest(saved))
  assert.equal(r.repeats,r.checked)
  assert.equal(r.sameMetrics,r.checked)
  assert.equal(r.mismatches.length,0)
  const a = r.rows.map(t=>t.candidate)
  console.log(JSON.stringify({group,n:r.n,rawStride:r.stride.ok,rawScheduled:r.candidate.ok,launched:r.candidate.launched,driven:r.candidate.driven,
     through:a.filter(m=>m.ok&&m.launched&&m.rig?.through).length,sustained:a.filter(m=>m.ok&&m.launched&&m.rig?.sustained).length,
     repeat:r.repeats,sha256:digest(r)}))
}
