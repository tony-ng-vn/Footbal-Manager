import {source,load,dir,store} from './record.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {scan} from './support.mjs'
const {run}=await load('research/phase1/timing/trial.mjs')
const {index}=await load('research/phase1/feet/feet.mjs')
const {digest,clock}=await source('trial')
const {variants}=await source('policy')
const funcs={...variants('selected'),clock}
const read=file=>gunzipSync(readFileSync(dir+'/'+file+'.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x))
const active=read('plant-details').filter(r=>r.active)
const cases=[...new Map(active.map(p=>[p.path,p])).values()]
const loaded=new Map(),out=[]
for(const t of cases){
 const {name,key,side,arm,path}=t
 if(!loaded.has(name))loaded.set(name,read(name))
 const {input,results}=loaded.get(name).find(x=>x.key===key&&x.side===side)
 const {trial:a}=run(input,arm==='fixed'?arm:'chosen',funcs[arm])
 const {trial:b}=run(input,'stride')
 assert.equal(digest([a.frames,a.hits]),path)
 assert.equal(digest([b.frames,b.hits]),results.stride.path)
 const h=a.hits[0],i=1-index(h.side)
 assert.equal(h.side,side)
 assert.deepEqual(a.frames.map(f=>f.boots[i]),b.frames.map(f=>f.boots[i]))
 const {step:discard,...s}=scan(a,h,true)
 assert.equal(JSON.stringify(s),JSON.stringify(t.support))
 const {step,...passive}=scan(b,h,true)
 assert.equal(s.lo,passive.lo)
 assert.equal(s.hi,passive.hi)
 assert.equal(s.support,passive.support)
 out.push({name,key,side,arm,path,passivePath:results.stride.path,activeK:h.k,activeTime:h.time,
    active:s,passive,deltaShoeMm:s.shoeMm-passive.shoeMm,
    deltaBandMm:s.fullMm===null||passive.fullMm===null?null:s.fullMm-passive.fullMm})
}
store('matched-plants.json',out)
const stats=a=>{
 a.sort((x,y)=>x-y)
 const n=a.length
 return [n,a[0],(a[n>>1]+a[(n-1)>>1])/2,a.at(-1)].map(x=>Number(x.toFixed(3)))
}
for(const slow of [false,true]){
 const data=out.filter(x=>(x.name==='slowFollow')===slow)
 console.log(slow?'slower repetition':'independent draws',data.length,'distinct active paths with exact matching support boot streams')
 for(const field of ['active','passive']){
  const rows=data.map(d=>d[field])
  console.log(field,'shoe mm',stats(rows.map(r=>r.shoeMm)),'full band mm',stats(rows.map(r=>r.fullMm).filter(Number.isFinite)),
  'intervals absent on',rows.filter(r=>r.missing.length).length,'paths. Frames above 3 mm on',rows.filter(r=>Math.max(...r.floor)>3).length,'paths.')
 }
 const delta=data.map(k=>k.deltaShoeMm)
 console.log('Active minus stride mm',stats(delta),'absolute change > 5 mm',delta.filter(x=>Math.abs(x)>5).length,'of which increase',delta.filter(x=>x>5).length)
 for(const r of data)if(r.side==='Right' && (r.active.missing.length||r.key==='9883509'||r.key==='9883517'||r.key==='9883521'))console.log(r.key,r.arm,r.active.shoeMm,r.passive.shoeMm,r.active.missing,r.passive.missing)
}
