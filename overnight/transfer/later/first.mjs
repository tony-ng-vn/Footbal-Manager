import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('../transfer/receipt.mjs',d))
const {examples}=await import(new URL('../transfer/challenges.mjs',d))
const {trim,command}=await import(new URL('window.mjs',d))
const {markers}=await import(new URL('markers.mjs',d))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const x=trim(t,examples(t)[0])
const r=command(x,markers(x))
assert(Math.abs(r.oldMarker.gap-.4042088481374606)<1e-12)
assert.equal(x.decisions.length,122)
assert.equal(x.roots.length,727)
console.log(r.outcome,r.extra,r.range,r.minimum,r.end)
writeFileSync(process.env.D+'/results/first.json',JSON.stringify(r,null,2)+'\n',{flag:'wx'})
