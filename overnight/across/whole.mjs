import {source,load,dir,store} from './record.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {scan} from './support.mjs'
const {run}=await load('research/phase1/timing/trial.mjs')
const {digest,clock}=await source('trial')
const {variants}=await source('policy')
const funcs={...variants('selected'),clock}
const groups=JSON.parse(readFileSync(dir+'/freeze.json')).groups
const rows=[]
let paths=0
for(const name of groups) {
 const data=gunzipSync(readFileSync(dir+'/'+name+'.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x))
 for(const {key,input,side,results} of data){
  const cache=new Map()
  for(const [arm,q] of Object.entries(results))if(q.forward){
   if(!cache.has(q.path)){
    const {trial}=run(input,['stride','fixed'].includes(arm)?arm:'chosen',funcs[arm])
    const {frames,hits}=trial
    assert.equal(digest([frames,hits]),q.path)
    const r=scan(trial,hits[0],true)
    assert.ok(r&&r.hitMm!==null&&r.hitMm <= q.support.rig.contactMm+1e-6)
    if(r.missing.length) console.log('uncovered interval',name,key,side,arm,r.lo,r.hi,r.missing,Math.max(...r.floor))
    const {step,...support}=r
    cache.set(q.path,support)
    paths++
   }
   const support=cache.get(q.path)
   const skin=q.check.skinMm,close=Math.abs(skin)<=5
   rows.push({name,key,arm,side,path:q.path,active:q.driven,close,long:q.sustained,skin,
     throughMm:q.support.rig.contactMm,spanMm:q.support.rig.spanMm,heelMm:q.support.fullHeelMm,support})
  }
 }
}
store('plant-details.jsonl.gz',rows)
console.log('Full anchor checks on',rows.length,'forward records from',paths,'distinct side paths across six panels')
