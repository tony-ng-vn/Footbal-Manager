// Condition the 83167 experiments on the exact two saved prefixes.
// After step 1158 use the independent live engine, never a pre-scripted response.
// The fresh fixtures run from kickoff without a tape.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {tap,lab} from './cases.mjs'
const {sha,DT,url,stock}=lab,{natural,watched,trace,traceData,impulses}=tap
const arm=process.env.ARM,O=process.env.O
assert(['verified','reference','both','candidate','r13','r14','r15'].includes(arm))
async function prefixPhysics(){
 const names=['contact','frame','compression']
 const modules=new Map()
 for(const name of names){
  const path='src/small-match/rules/'+name+'.ts'
  const source=stock(path).replaceAll("./compression.ts'","./compression.ts?prior'").replaceAll("./frame.ts'","./frame.ts?prior'").replaceAll("../ankle.ts'","../ankle.ts?prior'").replaceAll("../turf.ts'","../turf.ts?prior'")
  modules.set(url(path)+'?prior',source)
 }
 for (const path of ['src/small-match/ankle.ts','src/small-match/turf.ts'])
   modules.set(url(path)+'?prior',stock(path).replaceAll("./rules/frame.ts'","./rules/frame.ts?prior'"))
 const h=registerHooks({load(id,ctx,next){return modules.has(id)?{shortCircuit:true,format:'module-typescript',source:modules.get(id)}:next(id,ctx)}})
 try{return (await import(url('src/small-match/rules/contact.ts')+'?prior')).stepBall}
 finally{h.deregister()}
}
const prior=await prefixPhysics()
function finite(x){
 if(typeof x==='number')return Number.isFinite(x)
 return !x||typeof x!=='object'||Object.values(x).every(finite)
}
const run=(tag,parts)=>{
 const history=['stock','r9'].includes(tag),cut=history?1158:0,seed=history?83167:+tag,seconds=history?10.25:12
 if(!history)assert([9873900,9873901,9887900,9887901].includes(seed))
 const fixture=natural.reference(seed)
 if(!history){
   fixture.homeDirection=seed%2?-1:1
   if(seed%2)fixture.teams.reverse()
   const roster=fixture.teams[0].roster
   for(const key of ['peripheral','lead']) [roster[2][key],roster[9][key]]=[roster[9][key],roster[2][key]]
 }
 const info={tag,arm,parts,seed,seconds,cut,direction:fixture.homeDirection,teams:fixture.teams.map(q=>q.short),
  swappedProfiles:!history,config:sha(fixture),hashes:tap.hashes}
 const tape=new Map()
 if(tag==='r9'){
  const groups=traceData('height-free-r9-83167').groups.filter(g=>g.step<cut)
  for(const g of groups)tape.set(g.step,g)
  assert.equal(tape.size,11);info.tapeSHA=sha(groups)
 }
 const meter=trace(cut,{tape,inspect:history?[1152,1158,1160,1161,1176]:[0],subdivisions:parts})
 const original=meter.trace.run
 const states=[],archive=[]
 let checked=0
 meter.trace.run=(k,solve,...args)=>{
   if(k<cut)return original(k,prior,...args)
   // Use a copy to check the public, untapped solver on the same inputs and
   // with callback decisions already made by the single live referee.
   const pre=structuredClone(args.slice(0,8))
   const calls=[]
   if(args[8]){
     const stop=args[8]
     args[8]=(...input)=>{const value=stop(...input);calls.push(value);return value}
   }
   const out=original(k,solve,...args)
   if(history||out.contacts.length||out.frameHits?.length||out.exit){
     let j=0
     const twin=structuredClone(pre)
     if(args[8])twin[8]=()=>calls[j++]
     const z=tap.plain(...twin)
     assert.equal(sha(out),sha(z),'observer changed physical step '+k)
     assert.equal(sha(args[3]),sha(twin[3]))
     checked++
     archive.push({step:k,inputs:pre,inputHash:sha(pre),outputHash:sha(out),calls})
   }
   states.push([k,sha(out)])
   return out
 }
 const frames=[...watched.match(fixture,{seconds})],events=frames.flatMap(s=>s.events)
 const hits=events.filter(e=>impulses(e)&&e.time>=cut*DT-1e-12)
 assert.equal(hits.length,meter.contacts.length)
 assert(frames.every(s=>s.frame.players.length===22))
 assert(finite(frames)&&finite(meter.groups))
 const summary=meter.summary()
 const result={...info,preHash:sha(frames.filter(s=>s.frame.tick*6<=cut)),sampleHash:sha(frames),events:sha(events),matchHits:hits.length,
  frameCount:frames.length,rawCount:events.length,checked,summary,frameHashes:frames.map(s=>sha(s)),hits,states,groups:meter.groups}
 if(history){
   const earlier=traceData('height-'+tag+'-stock')
   assert.equal(result.preHash,earlier.preHash,'prefix')
   assert.equal(summary.starts[cut],earlier.input,'cut input')
   result.entryMatches=traceData('burst-starts').saved.filter(s=>s.source===tag).map(s=>[s.step,summary.starts[s.step]===s.inputHash])
   assert.equal(states.length,72)
   assert.equal(summary.playback,tag==='r9'?11:0)
 }
 const root=O+'/live-'+arm+'-'+tag+'-'+parts
 writeFileSync(root+'.json.gz',gzipSync(JSON.stringify({result,archive},(_,v)=>v instanceof Map||v instanceof Set?[...v]:v)))
 const {groups,frameHashes,states:_,hits:unused,...small}=result
 writeFileSync(root+'.json',JSON.stringify(small,null,2))
 console.log(arm,tag,parts,'n',summary.finiteSteps,'raw/onsets',summary.all.raw,summary.all.onsets,'peak',summary.peak.raw,'guard 0','checked',checked,'gaps',summary.support.open,'dupes',summary.support.duplicates,'maxFreshGap',summary.support.maxChordGap,'matches',JSON.stringify(result.entryMatches))
 return result
}
for(const tag of process.argv.slice(2)){
 const a=run(tag,32)
 if(['stock','r9'].includes(tag)&&arm==='candidate'){
   const b=run(tag,128)
   for(const k of ['preHash','sampleHash','events'])assert.equal(a[k],b[k])
   assert.deepEqual(a.summary.all,b.summary.all)
   assert.equal(a.summary.groupHash,b.summary.groupHash)
 }
}
