import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record}=await import(new URL('observe.mjs',root))
const {pack,unpack,verifyReceipt}=await import(new URL('receipt.mjs',root))
const t=await record(2201,'base',34,34,readArchive(process.env.O+'/original.json.gz'))
const bytes=pack(t)
const {rows,...summary}=verifyReceipt(bytes,t)
console.log(summary)
console.log(rows.map(r=>[r.stock,r.atStock.gap,r.outcome]))
const bad=JSON.parse(gunzipSync(bytes))
bad.input.ball[726][8]+=.001
assert.throws(()=>unpack(gzipSync(JSON.stringify(bad))),/Changed receipt/)
console.log('Mutated spin rejected')
writeFileSync(process.env.O+'/receipt-2201.json.gz',bytes,{flag:'wx'})
