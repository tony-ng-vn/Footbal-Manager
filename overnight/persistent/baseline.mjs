import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
const C=process.env.C, arm=process.env.ARM
const {sha,DT,v,ball}=await import(C+'/lab.mjs')
const {D,plain,hashes}=await import(C+'/caller/trace.mjs')
const {setup,f}=await import(C+'/caller/controls.mjs')
const r=name=>JSON.parse(readFileSync(C+'/'+name))
function revive(x) {
 const a=structuredClone(x.inputs)
 a[3].spent=new Set(a[3].spent);a[3].ankles=new Map(a[3].ankles)
 for(let i=5;i<a.length;i++)if(a[i]===null)a[i]=undefined
 assert.equal(sha(a),x.inputHash??x.hash)
 return a
}
const paths={}
for(const history of ['stock','r9']){
  const p='caller/paths/'+history+'-'+arm
  const text=gunzipSync(readFileSync(C+'/'+p+'.json.gz')).toString()
  const {archive,groups}=JSON.parse(text),meta=r(p+'.meta')
  assert.equal(sha(text),meta.archiveSHA256)
  assert.equal(sha(archive),meta.pathHash)
  assert.equal(sha(groups),meta.groupHash)
  let raw=0
  for(const row of archive){
    const out=plain(...revive(row))
    assert.equal(sha(out),row.outputHash)
    raw+=out.contacts.length
  }
  paths[history]={count:archive.length,raw,groupHash:meta.groupHash,input1158:archive[0].inputHash}
}
const inputs=revive(r('negative-1176.json'))
const gap=plain(...inputs).contacts.map(c=>[inputs[1][c.index].id,c.fraction])
const pressure=r('caller/pressure-'+arm+'.json')
assert.deepEqual(hashes,pressure.hashes)
let complete=0,fault=0
for(const row of pressure.rows){
  const {speed,ratio,gapMM,style}=row
  const b=ball(v(-ratio*speed));b.position.z=.005
  const feet=[f(-D,0,0,speed),f(D+gapMM/1000,0,0,-speed,0,Math.PI,'B')]
  if(style==='third')feet.push(f(0,-D-5*DT*.8,0,0,5,Math.PI/2,'C'))
  const args=setup(b,feet,1,false)
  assert.equal(sha(args),row.entry)
  try {assert.equal(sha(plain(...args)),row.hash);complete++}
  catch(e){assert.equal(e.message,row.fault);fault++}
}
console.log(JSON.stringify({arm,hashes,paths,gap,complete,fault,open:pressure.open}))
