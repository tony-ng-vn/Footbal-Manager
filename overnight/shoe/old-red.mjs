import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
const {capture,scenario}=await import(pathToFileURL(resolve('research/phase1/encounter/export.mjs')))
const {limbScreen}=await import(pathToFileURL(resolve('research/phase1/encounter/limbs.mjs')))
const {references}=await import(pathToFileURL(resolve('research/phase1/encounter/references.mjs')))
const {fingerprint}=await import(pathToFileURL(resolve('research/phase1/encounter/checks.mjs')))
const screen=limbScreen(), out=[]
for(const group of ['validation','broad']) {
  const lines=gunzipSync(readFileSync(process.env.E+'/frozen/'+group+'.jsonl.gz')).toString().trim().split('\n')
  for(const line of lines) {
    const r=JSON.parse(line)
    for(const arm of ['active','fixed']) {
      if (!r[arm].clearance) continue
      const path=scenario(String(r.key),r.side,arm,screen)
      assert.equal(fingerprint(path),r[arm].hash)
      const clip=capture('basis',path,screen), h=clip.hits[0]
      const ref=references(clip,[h.time])[0].players.find(p=>p.id===h.player).boots.find(b=>b.side===h.side)
      out.push(ref.skinMm)
    }
  }
}
const old=JSON.parse(readFileSync(process.env.E+'/skin-audit.json'))
assert.deepEqual(out,old.result.map(r=>r.skinMm))
console.log('Identical runs',out.length,'mm',Math.min(...out),Math.max(...out),'within 2 mm',out.filter(x=>Math.abs(x)<=2).length)
assert.equal(out.filter(x=>Math.abs(x)<=2).length,44,'sphere sweep should meet the visible boot')
