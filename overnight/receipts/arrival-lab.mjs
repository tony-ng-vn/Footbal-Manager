// Read only. Recreate the complete movements with the frozen engine. Verify the archived scores first.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const {trajectory}=await import(pathToFileURL(process.argv[2]+'/research/phase1/timing/export.mjs'))
const valid=[],counts={},pairs=new Map()
for(const name of ['validation','final','broad']){
  const raw=readFileSync(new URL('../timing/frozen/'+name+'.jsonl.gz',import.meta.url))
  counts[name]={hash:createHash('sha256').update(raw).digest('hex'),n:0,contacts:0}
  for (const row of gunzipSync(raw).toString().trim().split('\n').map(JSON.parse)){
    const z=trajectory(row,'chosen')
    assert.ok(!z.intervention)
    counts[name].n++
    assert.equal(z.impacts.length>0,!!row.chosen.first)
    const pair=pairs.get(row.key)??{}
    assert.equal(pair[row.side],undefined)
    pair[row.side]=z
    pairs.set(row.key,pair)
    if(!z.impacts.length)continue
    counts[name].contacts++
    const k=z.impacts[0].k
    const p=z.frames.slice(0,k+1).reverse().map(f=>[f.x,0])
    const b=z.frames.slice(0,k+1).reverse().map(f=>[f.ball.position.x,f.ball.position.y])
    const length=Math.hypot(...b[0].map((v,i)=>v-b.at(-1)[i]))
    const chord=b[0].map((v,i)=>(v-b.at(-1)[i])/(k*z.dt))
    const gap=Math.hypot(...p[0].map((v,i)=>v-b[0][i]))
    assert.ok(k>0 && Math.round(1/z.dt)===120)
    valid.push({key:row.key,side:row.side,group:name,clock:120,p,b,length,chord,gap,stamp:z.impacts[0].time})
  }
}
let hits=0
for (const {Left,Right} of pairs.values()) {
  assert.ok(Left&&Right)
  if(!Left.impacts.length&&!Right.impacts.length) continue
  hits++
}
console.log(JSON.stringify({valid,counts,inputs:pairs.size,hits}))
