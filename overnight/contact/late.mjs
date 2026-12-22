import {from,save,P,hash} from './lib.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {play,comparison,summary,diff} from './compare.mjs'
import {isDeepStrictEqual as same} from 'node:util'
import assert from 'node:assert/strict'
const {location,lateArms}=await from('encounter/late')
const {A,B}=await from('encounter/design')
const original=JSON.parse(gunzipSync(readFileSync(P+'/encounter/round16.json.gz')))
assert.equal(original.length,126)
const out=[]
const single=new Map()
function prefix(x,y){return same(x,y.slice(0,x.length))}
for(const row of original){
 const {side,i,j,missed,changed}=row
 const spec=location(side,i,j)
 assert.equal(hash(spec),hash(row.spec))
 const lanes=lateArms(spec)
 if(!single.has(side))single.set(side,play(spec.start,lanes.solo))
 const solo=single.get(side), pair=play(spec.start,lanes.stride),alone=play(spec.start,lanes.aloneStride)
 const held=prefix(pair.r.people[A].poses,solo.r.people[A].poses)&&prefix(pair.r.people[B].poses,alone.r.people[B].poses)
 const commands=prefix(pair.r.people[A].decisions,solo.r.people[A].decisions)
 const [a,b]=pair.r.hits
 const sameFirst=a?.player!==A||same(a,solo.r.hits[0])
 const changedNow=!!(solo.m.clean&&alone.m.clean&&pair.m.clean&&a?.player===A&&b?.player===B&&b.time!==alone.r.hits[0]?.time)
 const old=summary(row.stride),now=summary(pair.m,pair.events)
 const both=summary(alone.m,alone.events)
 out.push({side,i,j,missed,changed,changedNow,held,commands,sameFirst,old,now,d:diff(old,now),alone:both,aloneOld:summary(row.aloneStride),solo:summary(solo.m)})
}
const n=fn=>out.filter(fn).length
for(const k of ['old','now','aloneOld','alone']){
 const m=f=>n(x=>f(x[k]))
 console.log(k,'clean',m(x=>x.clean),'A',m(x=>x.clean&&x.first==='A'),'B',m(x=>x.clean&&x.first==='B'),'AB',m(x=>x.clean&&x.seq==='AB'),'A credit',m(x=>x.A?.credit),'B credit',m(x=>x.B?.credit),'stop',m(x=>x.stop),'invalid',m(x=>x.invalid))
}
console.log('missed',n(x=>x.missed),'restored same step',n(x=>x.missed&&x.now.clean&&x.now.seq.startsWith('AB')&&x.now.hits[0].k===x.now.hits[1].k),
 'changed',n(x=>x.changed),'to',n(x=>x.changedNow),'lost',n(x=>x.changed&&!x.changedNow),'gain',n(x=>!x.changed&&x.changedNow),
 'time flags',n(x=>Math.abs(x.d.deltas[0]?.us)>100),'angle',n(x=>x.d.deltas[0]?.deg>1),
 'motion mismatch',n(x=>!x.held),'command mismatch',n(x=>!x.commands),'A mismatch',n(x=>!x.sameFirst))
for(const x of out.filter(x=>x.missed||x.now.stop||x.changed&&!x.changedNow))
 console.log(x.side,x.i,x.j,x.old.invalid?.cause??x.old.invalid?.reason,x.now.seq,x.now.stop?.reason,x.now.hits.map(y=>[y.k,y.time,y.gap]))
save(process.argv[2],out)
