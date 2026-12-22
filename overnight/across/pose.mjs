// Offline, no-ball pose diagnostic. Never run these combinations in a trial.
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
const pairs=JSON.parse(readFileSync(dir+'/matched-plants.json'))
const loaded=new Map(),out=[]
for(const ref of pairs){
 const {name,key,side,arm,path,activeK:k}=ref
 if(!loaded.has(name))loaded.set(name,read(name))
 const {input}=loaded.get(name).find(x=>x.key===key&&x.side===side)
 function factual(id,hash){
  const {trial:{frames,hits}}=run(input,['fixed','stride'].includes(id)?id:'chosen',funcs[id])
  assert.equal(digest([frames,hits]),hash)
  return frames.map(({x,vx,phase,cadence,idle,weights,kick,boots})=>({x,vx,phase,cadence,idle,weights,kick,boots}))
 }
 const active=factual(arm,path),passive=factual('stride',ref.passivePath)
 for(const [j,f] of active.entries()){
  const g=passive[j]
  for(const field of ['x','vx','phase','cadence','idle']) assert.equal(f[field],g[field],field)
  assert.deepEqual(f.boots[1-index(side)],g.boots[1-index(side)])
 }
 const inspect=(mix,markers)=>{
  const frames=mix.map((f,j)=>({...f,boots:markers[j].boots}))
  const {step,...measurement}=scan({frames,input:{side}},{k,side},true)
  return measurement
 }
 const x=inspect(active,active),y=inspect(passive,passive)
 assert.equal(JSON.stringify(x),JSON.stringify(ref.active))
 assert.equal(JSON.stringify(y),JSON.stringify(ref.passive))
 const mix=inspect(active,passive),leg=inspect(passive,active)
 const compare=(a,b)=>Math.abs(a.shoeMm-b.shoeMm)
 out.push({name,key,arm,side,path,mix,leg,active:x.shoeMm,passive:y.shoeMm,
  mixToActive:compare(mix,x),mixToStride:compare(mix,y),legToActive:compare(leg,x),legToStride:compare(leg,y)})
}
store('pose-diagnostic.json',out)
for(const slow of [false,true]){
 const rows=out.filter(x=>(x.name==='slowFollow')===slow)
 console.log(slow?'dependent slow':'original groups',rows.length,'paths')
 for(const k of ['active','passive','mix','leg','mixToActive','legToStride','mixToStride','legToActive']){
  const a=rows.map(x=>x[k].shoeMm??x[k]).sort((a,b)=>a-b),n=a.length
  console.log(k,[a[0],(a[n>>1]+a[(n-1)>>1])/2,a.at(-1)].map(u=>Number(u.toFixed(4))),a.filter(u=>u>5).length,'above 5 mm')
 }
 console.log('missing intervals in mix',rows.filter(x=>x.mix.missing.length).length,'leg',rows.filter(x=>x.leg.missing.length).length)
}
