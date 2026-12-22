// Read-only measurement of a first impact. From the unmodified reviewed checkout.
import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const here = fileURLToPath(new URL('.',import.meta.url))
const head = execFileSync('git',['rev-parse','HEAD'], {encoding:'utf8'}).trim()
assert.equal(head,'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
const sources = ['src/physics/motion.ts','src/physics/types.ts','src/physics/strike.ts']
for (const file of sources) assert.deepEqual(fs.readFileSync(file),execFileSync('git',['show',head+':'+file]))
const {advance} = await import(pathToFileURL(process.cwd()+'/src/physics/motion.ts'))
const out = { head,logs:{},rows:[],miss:0 }
for (const part of ['segments','edge-segments']) {
  const bytes=fs.readFileSync(here+'../timing/frozen/'+part+'.jsonl.gz')
  out.logs[part]=createHash('sha256').update(bytes).digest('hex')
  for (const text of gunzipSync(bytes).toString('utf8').trim().split('\n')) {
    const r=JSON.parse(text)
    if (!r.impacts.length) { out.miss++;continue }
    const c=r.impacts[0], side=r.order.indexOf(c.side)
    const p=r.frames[c.k].boots[side][c.part], b=r.frames[c.k+1].boots[side][c.part]
    const pos=['x','y','z'].map(a=>p[a]+c.fraction*(b[a]-p[a]))
    const window=(1-c.fraction)*r.dt
    assert.ok(window>1e-9)
    const series=[1e-9, ...[16,8,4,2,1].map(q=>window/q)].map(h=>{
      const a=structuredClone(c.outgoing), bounced=advance(a,r.turf,h)
      return {h,bounced,a}
    })
    const end=r.frames[c.k+1].ball
    let err=0
    for(const a of ['position','velocity','spin'])for(const i of ['x','y','z'])
      err=Math.max(err,Math.abs(series.at(-1).a[a][i]-end[a][i]))
    if(err>1e-8)throw Error([r.key,c.k,err])
    out.rows.push({id:[part,r.group,r.key,r.arm,r.side], pos,c,err,series,surface:r.turf.surface,
      next:r.impacts.length>1?r.impacts[1]:null})
  }
}
assert.equal(out.rows.length,34)
assert.equal(out.miss,8)
fs.writeFileSync(here+'floor-probe.json',JSON.stringify(out)+'\n',{flag:'wx'})
console.log(out.rows.length,'records',out.miss,'misses. Max end error',Math.max(...out.rows.map(r=>r.err)))
