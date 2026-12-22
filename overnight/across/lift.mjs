// Keep the two exceptional whole-plant observations and their passive counterparts.
import {source,dir,proof,store,capture} from './record.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {execute,describe}=await source('trial')
const {reserve}=await source('policy')
const pairs=JSON.parse(readFileSync(dir+'/matched-plants.json')).filter(p=>p.active.missing.length)
const output=[],manifest=[]
for(const p of pairs) {
 const {name:group,key,side}=p
 const row=gunzipSync(readFileSync(dir+'/'+group+'.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x)).find(r=>r.key===key && r.side===side)
 const records=execute(row.input,{reserve})
 for(const arm of ['stride',p.arm]){
  const r=records[arm]
  const q=describe(r,records.stride)
  const name=[group,key,side,arm].join('/')
  assert.equal(JSON.stringify(q),JSON.stringify(row.results[arm]))
  const data=proof(r,q)
  const clip=capture(name,row.input,arm,r,q,data)
  const note=arm==='stride'?p.passive:p.active
  assert.equal(note.floor.length,note.hi-note.lo+1)
  clip.oppositeSupport={...note,activeK:p.activeK}
  output.push(clip)
  manifest.push({bundle:'lift',line:output.length,name,path:q.path,events:data.events,stop:q.check.cutoff,elapsed:q.elapsed,
     launch:q.launched?q.exit.time:null,lowPointMaxMm:Math.max(...note.floor),uncovered:note.missing})
 }
}
assert.equal(output.length,4)
store('replay/lift.jsonl.gz',output)
store('replay/lift-index.json',{manifest})
console.log('Verified',manifest.length,'additional validation paths where the kick changed the lowest point of the other boot')
