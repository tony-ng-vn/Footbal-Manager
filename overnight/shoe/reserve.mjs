// Supplemental verification driver outside the sealed laboratory, from the
// checkout root. Use only frozen movement, release, detector and scorer.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const source=p=>import(pathToFileURL(resolve('research/phase1',p)))
const {edges}=await source('shoe/situations.mjs')
const {input,hash}=await source('shoe/inputs.mjs')
const {incoming}=await source('feet/feet.mjs')
const {build,sizes}=await source('shoe/bake.mjs')
const {selected}=await source('shoe/choice.mjs')
const {evaluate}=await source('shoe/run.mjs')
const {summary,compact}=await source('shoe/score.mjs')
const {predict}=await source('shoe/collider.mjs')
const {motion}=await source('feet/feet.mjs')
const shoes=build(selected),rows=[]
function include(r) {
  const v=evaluate(r,shoes,selected,{audit:true,verify:true,inspectMiss:true},rows.length)
  const {stats,...plain}=predict(r,motion,shoes,{...selected,box:false})
  const {stats:other,...accelerated}=v.trial
  assert.deepEqual(plain,accelerated)
  rows.push(v)
}
let i=0
for(const r of edges(9881900,100)) {
  const column=i%10,row=Math.floor(i/10),offset=84
  include(r)
  const p=r.people[0],person={config:p.config,poses:p.poses.slice(offset)}
  const releases={
    behind:{distance:.15,lane:-.45+.10*column,speed:16+row*.75,angle:Math.PI+(row-4.5)*.024},
    oblique:{distance:1.14+.133*column,lane:1.04,speed:14+row*.69,angle:-Math.PI/2+(row-4.5)*.051},
  }
  for(const [group,d] of Object.entries(releases)) {
    const start={...r.start,...d,offset,height:0}
    include(input(r.name+'-'+group,[person],incoming(start),{group,start}))
  }
  i++
}
assert.equal(rows.length,300)
const data=JSON.stringify(rows)+'\n',all=summary(rows),groups={}
for(const name of ['edge','behind','oblique'])groups[name]=summary(rows.filter(r=>r.group===name))
const report={set:'reserve',revision:'boxed',sizes:sizes(shoes),anatomy:rows[0].anatomy,hash:hash(data),all,groups}
const file=process.argv[2]
writeFileSync(file+'.json.gz',gzipSync(data),{flag:'wx'})
writeFileSync(file+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
for(const [k,v] of Object.entries({all,...groups})) console.log(k,JSON.stringify(compact(v)))
