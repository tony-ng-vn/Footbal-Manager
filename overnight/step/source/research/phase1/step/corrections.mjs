// Retain the original reports. Recompute all of them, checking every field.
// The old cut split the ball only. Count each motor chord once.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { incident, hash } from './archive.mjs'
import { compare } from './study.mjs'
import { envelope } from './envelope.mjs'
import { save } from './checks.mjs'

const input=await incident('focal')
const all=compare(input,['gait','zero','once','retry','confirm'])
const old=name=>JSON.parse(readFileSync(resolve(process.env.S,'results',name+'.json')))
const changes=[]
function check(name,value) {
  const before=old(name),after=JSON.parse(JSON.stringify(value))
  function walk(a,b,key) {
    if (a===b) return
    if (a && b && typeof a==='object' && typeof b==='object') {
      assert.deepEqual(Object.keys(a),Object.keys(b))
      for (const k of Object.keys(a)) walk(a[k],b[k],key+'.'+k)
      return
    }
    console.log(name,key,a,b)
    assert(key.endsWith('.kinematics.longestNoPlantMs'))
    assert(Math.abs(a-b-1000/120)<1e-8)
    changes.push({name,key,before:a,after:b})
  }
  walk(before,after,'')
  return {name,original:hash(before),corrected:hash(after)}
}
const reports=[]
for (const name of ['baseline','first','retry','clock']) {
  const arms=old(name).arms.map(({mode})=>all.arms.find(v=>v.mode===mode))
  reports.push(check(name,{input:all.input,arms}))
}
reports.push(check('envelope-focal',envelope(input)))
assert(changes.length)
save('corrections',{reports,changes})
