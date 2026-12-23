import './generators.mjs'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {O,from,hash,save} from './lib.mjs'
import {play,lanes,comparison,eligibility,summary} from './compare.mjs'
import {effect} from './effect.mjs'
const {draw:solo,starts:timingStarts}=await from('timing/starts')
const {draw:pair,starts:pairStarts}=await from('encounter/starts')
const reference=timingStarts('controls').next().value.start
const groups={'solo-ordinary':[9879500,16],'solo-wider':[9879600,16],
  'pair-ordinary':[9879700,16],'pair-wider':[9879800,16],'angle-oblique':[9879900,32]}
function source(name,key) {
 const [kind,scale]=name.split('-')
 if(kind==='pair')return pair(scale==='wider'?'broad':'validation',key)
 const physical={...reference,...solo(key,scale!=='ordinary')}
 if(kind==='angle')physical.angle=(physical.angle<0?-1:1)*(.20+.30*Math.abs(physical.angle)/.11)
 return side=>({start:{...physical,side}})
}
function smoke(){
 for(const [scale,block] of [['ordinary','validation'],['wider','broad']]){
  const {key,start}=timingStarts(block).next().value
  const s=source('solo-'+scale,key)
  assert.deepEqual(s('Right').start,{...start,side:'Right'})
  const [x,y]=[...pairStarts(block)]
  const f=source('pair-'+scale,x.key)
  for(const v of [x,y])assert.deepEqual(v.spec,f(v.side))
 }
 console.log('Original timing and encounter generators match archived validation and broad openings.')
}
function seal(){
 const path=O+'/freeze.json', seal=JSON.parse(readFileSync(path))
 const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
 assert.deepEqual(groups,seal.groups)
 for(const [file,digest] of Object.entries(seal.files))assert.equal(sha(file),digest,file)
 for(const [file,digest] of Object.entries(seal.evidence))assert.equal(sha(resolve(O,file)),digest,file)
 return sha(path)
}
function digest({r,events}){
 const actor=Object.keys(r.people).sort().map(id=>{
   const p=r.people[id]
   return [id,p.observations,p.decisions,p.exit,p.poses.map(f=>[f.x,f.y,f.phase,f.boots.map(b=>[b.toe,b.heel])])]
 })
 const steps=events.map(({labels,gaps,...v})=>[v,labels.map((n,i)=>[n,gaps[i]]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)])
 return hash([r.balls,r.hits,steps,actor,r.stop])
}
function brackets({r,events}){
 const paths=Object.values(r.people)
 const pose=k=>paths.map(({id,poses})=>({id,boots:poses[k].boots.map(({toe,heel})=>({toe,heel}))}))
 const keys=new Set(events.map(e=>e.k))
 if(r.stop)keys.add(r.stop.k)
 return Object.fromEntries([...keys].map(k=>[k,[{poses:pose(k)},{poses:pose(k+1)}]]))
}
function study(name,repeat,proof){
 const [first,count]=groups[name],kind=name.split('-')[0],isPair=kind==='pair'
 const target=(process.env.OUT??O+'/fresh')+'/'+name+'.json.gz'
 if(!repeat)assert.ok(!existsSync(target))
 const old=repeat?JSON.parse(gunzipSync(readFileSync(target))):null
 if(old)assert.equal(old.proof,proof)
 const rows=[]
 let runs=0,stock=0,reverse=0
 const mismatches=[]
 for(let key=first;key<first+count;key++){
  const make=source(name,key)
  for(const side of ['Right','Left']){
   const spec=make(side), options=lanes(isPair?'pair':'solo',spec)
   const arms={},previous={},current={}
   const names=isPair?['solo','aloneB','stride','active','fixed','fixedSolo']:['stride','fixed','chosen']
   const stored=old?.rows[rows.length]
   if(repeat)assert.deepEqual([key,side,JSON.parse(JSON.stringify(spec))],[stored.key,stored.side,stored.spec])
   for(const arm of names){
     const actors=options[arm],flip=repeat&&arm==='active'
     if(flip)reverse++
     const b=play(spec.start,flip?actors.toReversed():actors)
     runs++
     const fingerprint=digest(b)
     if(repeat){
       const ref=stored.arms[arm]
       if(fingerprint!==ref.digest||hash(summary(b.m,b.events))!==hash(ref.now))
         mismatches.push({key,side,arm,flip,fingerprint,expected:ref.digest})
       continue
     }
     const a=play(spec.start,actors,true)
     stock++
     const v=comparison(a,b)
     const actor=actors.find(x=>x.id===a.r.hits[0]?.player)
     previous[arm]=v.old
     current[arm]=v.now
     arms[arm]={...v,digest:fingerprint,physical:effect(a.r.hits[0],actor,v),events:b.events,brackets:brackets(b)}
   }
   rows.push({key,side,spec,arms,was:eligibility(previous),now:eligibility(current)})
  }
 }
 console.log(name,'draws',count,'rows',rows.length,'candidate',runs,'original',stock,'reversed',reverse,'mismatches',mismatches.length)
 if(repeat){
   assert.equal(old.runs,runs)
   if(mismatches.length)console.log(JSON.stringify(mismatches.slice(0,6)))
   assert.equal(mismatches.length,0)
 }else save(target,{kind,group:name,rows,runs,stock,proof})
}
if(process.argv.includes('--smoke'))smoke()
else{
 const proof=seal()
 const repeat=process.argv.includes('--repeat')
 for(const name of process.argv.slice(2).filter(x=>!x.startsWith('--'))){
   assert.ok(Object.hasOwn(groups,name))
   study(name,repeat,proof)
 }
}
