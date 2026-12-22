// Fetch only the four public, pinned numeric inputs and verify each Git blob. Keep no raw files.
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {analyzeRunning} from './force-metrics.mjs'
import {verifyForce} from './force-controls.mjs'
const input=JSON.parse(await readFile(new URL('force-source.json',import.meta.url),'utf8'))
assert.equal(input.repo,'opensim-org/opensim-models')
assert.equal(input.commit,'d9b05d470b1a481c222372c85b75772faf8f7792')
assert.equal(input.root,'Pipelines/Hamner')
const data={},files={}
for(const [path,id] of Object.entries(input.ids)){
 assert.ok(/^[a-z0-9._]+$/i.test(path))
 const url='https://raw.githubusercontent.com/'+input.repo+'/'+input.commit+'/'+input.root+'/'+path
 const res=await fetch(url,{signal:AbortSignal.timeout(5000),redirect:'error'})
 assert.equal(res.status,200)
 const b=Buffer.from(await res.arrayBuffer())
 assert.ok(b.length<1000000)
 const git=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')
 assert.equal(git,id)
 data[path]=b.toString('utf8')
 files[path]={size:b.length,sha256:createHash('sha256').update(b).digest('hex')}
}
assert.ok(verifyForce(analyzeRunning,data))
const result=analyzeRunning(data)
for(const s of [result.first,result.second]){
 assert.ok(s.mapping[0]*2>s.mapping[1])
 assert.ok(s.main.jaccard>s.tests.swapped.jaccard)
 assert.ok(s.tests.common.jaccard>s.tests.lagged.jaccard)
}
const target=new URL('force-summary.json',import.meta.url)
if(process.argv.includes('--verify'))assert.deepEqual({files,result},JSON.parse(await readFile(target,'utf8')))
else await writeFile(target,JSON.stringify({files,result},null,1)+'\n',{flag:'wx'})
console.log('Verified 4 exact blobs, 600 paired instants and clock and label controls',result.second.main)
