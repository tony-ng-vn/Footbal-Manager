import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { incident, hash } from './archive.mjs'
import { compare } from './study.mjs'

const [key,arms,save,command='write'] = process.argv.slice(2)
assert(/^[a-z0-9-]+$/.test(save))
const input=await incident(key)
const report=compare(input,arms.split(','))
console.log(report.input)
for (const r of report.arms) console.log(r.mode,r.checked,'launches',r.launches,'attempts',r.attempts.length,
  'cut',r.cut?.shoe.mm,r.cut?.marker.mm,'end',r.end?.time,r.end?.shoe.mm,r.end?.marker.mm,
  'warning',r.warning?.time,'surface',r.firstSurface?.time,'marker',r.firstMarker?.time)
const bytes=JSON.stringify(report,null,2)+'\n'
const file=join(process.env.S,'results',save+'.json')
if (command==='check') assert.ok(readFileSync(file,'utf8')===bytes,'Changed '+save)
else {
  assert.equal(command,'write')
  writeFileSync(file,bytes,{flag:'wx'})
}
console.log(command,save,hash(report))
