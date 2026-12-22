import {target} from './room-geometry.mjs'
import {pathToFileURL} from 'node:url'
import {fileURLToPath} from 'node:url'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {gunzipSync,gzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(execFileSync('git',['diff','--name-only','HEAD','--','src'],{encoding:'utf8'}),'')
const seed=Number(process.argv[2])
const root=fileURLToPath(new URL('.',import.meta.url))
const out=root+'room-'+seed+'.json.gz'
assert.equal(existsSync(out),false)
const {match,reference}=await import(pathToFileURL(process.cwd()+'/src/eleven/match.ts'))
const config=reference(seed)
const file=readFileSync(root+'run-cues'+seed+'.json.gz')
const receipt=JSON.parse(readFileSync(root+'run-sim'+seed+'.json','utf8'))
assert.equal(receipt.sha256,createHash('sha256').update(file).digest('hex'))
const {reads,digest}=JSON.parse(gunzipSync(file).toString())
const windows=new Map(),key=(id,t)=>id+'-'+t
for(const r of reads){
  for(let i=r.k+1;i<=r.e;i++){
    assert.equal(windows.has(key(r.actor,i)),false)
    windows.set(key(r.actor,i),[r.time,r.route[i-r.k+8]])
  }
}
const records=[],events=[]
let maxError=0,prev
const read=new Map()
function observe(b,i){
 if(i.action!=='receive')return
 const s=b.self,z=b.ball
 const d=target(s,z,config.pitch)
 const k=key(s.id,b.tick)
 const a=i.reason.startsWith('Let the ball')?'room':i.reason.startsWith('Line up my foot')?'race':'?'
 assert.notEqual(a,'?')
 const error=Math.hypot(d.x-i.target.x,d.y-i.target.y)
 const along=(i.target.x-s.x)*d.dx+(i.target.y-s.y)*d.dy
 if(a==='room'){
    maxError=Math.max(maxError,error)
    assert.equal(z.age,0)
    assert.ok(error<1e-8,JSON.stringify([b.tick,s.id,error,d]))
    if(d.kind==='regular'){
      assert.ok(Math.abs(along+.11+.75*d.t*d.t)<1e-8)
      assert.ok(along<0)
    }
 }
 const v=windows.get(k)
 if(v){
  assert.equal(v[1][0],b.tick)
  assert.equal(v[1][1],'receive')
  assert.equal(v[1][7],i.target.x)
  assert.equal(v[1][8],i.target.y)
 }
 const q={tick:b.tick,id:s.id,age:z.age,arm:a,hit:v?.[0]??null,type:d.kind,along,clock:d.t,speed:d.speed,
          personalAlong:s.vx*d.dx+s.vy*d.dy,perception:[z.x,z.y,z.vx,z.vy],error}
 records.push(q)
 read.set(k,i)
}
for(const sample of match(config,{seconds:300,observe})){
 events.push(...sample.events)
 const f=sample.frame
 for(const [idx,i] of f.intents.entries()){
   const k=key(f.players[idx].id,f.tick)
   if(i.action==='receive'){
     assert.deepEqual(read.get(k).target,i.target)
     read.delete(k)
   }
 }
}
assert.equal(read.size,0)
assert.equal(createHash('sha256').update(JSON.stringify(events)).digest('hex'),digest)
writeFileSync(out,gzipSync(JSON.stringify({seed,digest,maxError,records})),{flag:'wx'})
console.log(seed,records.length,records.filter(q=>q.arm==='room').length,maxError)
