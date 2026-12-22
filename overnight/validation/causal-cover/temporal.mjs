import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {K,C}=process.env
const {protect}=await import(K+'/response.ts')
const [base]=JSON.parse(readFileSync(C+'/negative-1.json'))
const o={rank:1,old:base.entry,end:base.effect.entryEnd}
const stock=protect(o,base.effect)
const afterEntry=protect(o,{...base.effect,priorBody:base.entry.entered+1})
const lateRequest=protect(o,{...base.effect,revision:base.entry.entered})
console.log(JSON.stringify({stock,afterEntry,lateRequest}))
assert(stock && !afterEntry && !lateRequest,'An entry cannot be caused by movement after crossing')
