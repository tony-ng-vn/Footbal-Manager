import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
const C=fileURLToPath(new URL('.',import.meta.url))
const read=f=>JSON.parse(readFileSync(C+f+'.json'))
const frozen=read('development'),reconstructed=read('verified/development')
const {version,...newReport}=reconstructed,{version:former,...oldReport}=frozen
assert.notEqual(version,former)
assert.equal(version,read('verified/clock-audit').version)
assert.deepEqual(newReport,oldReport)
const checkScore=read('verified/compare')
assert.equal(checkScore.safety,'retained')
assert.equal(checkScore.diagnostic.passed,false)
assert.equal(checkScore.phases[1].matched,49)
for(const phase of checkScore.phases){
 assert.equal(phase.unmatchedBefore.length+phase.unmatchedAfter.length+phase.lost.length+phase.gained.length+phase.noPair.length,0)
}
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
for(const [pack,folder] of [['frozen-pack','frozen'],['pack','scorer']]){
 const receipt=read(pack)
 for(const [f,h] of Object.entries(receipt.files)){
  assert.equal(sha(C+folder+'/'+f),h)
  if(folder==='scorer')assert.equal(sha(f),h)
 }
}
for(const side of ['controls','stress'])assert.deepEqual(read(side),read('verified/'+side))
const summary=read('summary')
const table={former,version,unchangedExceptVersion:true,sameControlsAndStress:true}
const byKind=(rows,selector)=>Object.fromEntries([...new Set(rows.map(selector))].map(n=>[n,rows.filter(x=>selector(x)===n).length]))
const rounded=n=>n===null||n===undefined?null:Math.round(n*1000)/1000
const description=(row,r,phase)=>{
 const v=r[phase]
 const other=row.responses.find(o=>o.loss===r.loss&&o.rank!==r.rank)
 return {key:row.key,loss:r.loss,tick:r.tick,initial:rounded(r.initial),id:r.id,rank:r.rank,observed:r.winner,
  phase,cue:v?.start,ongoing:phase==='early'?r.earlyOngoing:null,facing:v?.facingThreat,travelling:v?.travellingToward,
  prior:v?.incoming.action,action:v?.request.action,revision:v?.revision,issued:v?.pairedRequest,active:v?.activeRequest,
  body:v?.body,priorBody:v?.priorBody,startGap:rounded(v?.initial),gap:rounded(v?.closed.distance),held:rounded(v?.closed.held),
  stopped:rounded(v?.closed.stopped),fixed:rounded(v?.closed.fixed),omitted:rounded(v?.closed.omitted),status:v?.status,
  affiliation:v?.affiliation??null,omitRival:v?.rivalTest,runnerTouch:r.runnerTouch,
  partner:{id:other.id,rank:other.rank,status:other[phase]?.status??other.missing,at:other[phase]?.start}}
}
for(const split of ['development','compact','advanced']){
 const data=read(split),rec=summary[split]
 assert.equal(data.version,former)
 const report=table[split]={original:rec.original,required:data.required,assisted:rec.assisted,
  phaseCounts:[],responses:[],outcomes:[],firstFree:[],unavailable:[],byArm:{}}
 const all=data.rows.flatMap(row=>row.responses.map(r=>({row,r})))
 for(const rank of data.stats){
  for(const phase of ['early','confirmed','pass']){
   const pairs=all.filter(({r})=>r.rank===rank.rank&&r[phase])
   const n=p=>pairs.filter(({r})=>p(r[phase],r)).length
   const s=rank[phase]
   assert.equal(pairs.length,s.seen)
   report.phaseCounts.push({phase,rank:rank.rank,eligible:s.opportunities,seen:s.seen,missing:s.missing,reasons:s.missingReasons,
    complete:s.complete,cut:s.seen-s.complete,issued:s.issued,physical:s.physical,cleanRequestOnly:s.status['request only']??0,
    ongoing:phase==='early'?n((v,r)=>r.earlyOngoing):null,interacting:s.status.interaction??0,
    active:s.active,closing:s.closerThanControls,positive:s.cueHelpedClose,adverse:s.cueHurtDistance,
    available:s.availableLanes,alreadyScreening:s.alreadyScreening,newScreens:s.newScreens,cueScreens:s.cueHelpedScreen,
    affiliationBetter:s.affiliationBetter,carrierOmissions:s.carrierOmissions,carrierChanges:s.carrierChanges,
    facing:s.facing,travelling:s.travelling,facingWithoutTravel:n(v=>v.facingThreat&&v.travellingToward===false),
    travelWithoutFacing:n(v=>!v.facingThreat&&v.travellingToward)})
   for(const {row,r} of pairs)if(r[phase].cueClosing||r[phase].cueScreening)report.responses.push(description(row,r,phase))
  }
 }
 if(split==='development')continue
 for(const g of read('verified/'+split+'-free')){
  if(!g.details){report.unavailable.push(g.key);continue}
  const row=data.rows.find(r=>r.key===g.key)
  const witness=row.responses.find(i=>i.id===g.details[0].id&&i.confirmed?.start===g.details[0].tick)
  report.firstFree.push(description(row,witness,'confirmed'))
  for(const x of g.details){
   const outcome=y=>({status:y.entry.status,tick:y.entry.entered,contribution:rounded(y.entry.gainMetres),gap:rounded(y.minBallGap),
    pass:rounded(y.pass?.time),touch:rounded(y.runnerTouch?.time),regain:y.stop?.kind==='control'?rounded(y.stop.time):null,
    ending:y.stop?.kind??'full',lastLive:y.lastLive})
   report.outcomes.push({key:g.key,runner:x.id,tick:x.tick,arm:x.arm,first:x.first,actual:outcome(x.actual),other:outcome(x.alternative),
     delta:rounded(x.delay),clock:x.last,commonEnd:x.commonEnd})
  }
 }
 for(const arm of ['hold','miss']){
  const list=report.outcomes.filter(r=>r.arm===arm)
  const counts=list=>({entries:byKind(list,x=>x.status),touches:list.filter(x=>x.touch!==null).length,regains:list.filter(x=>x.regain!==null).length})
  report.byArm[arm]={n:list.length,actual:counts(list.map(x=>x.actual)),other:counts(list.map(x=>x.other)),
    changed: Object.fromEntries(['request','body','ball','events'].map(k=>[k,list.filter(x=>x.first[k]!=null).length]))}
 }
}
console.log(JSON.stringify(table,null,2))
for(const name of ['development','compact','advanced']){
 const r=table[name]
 console.error(name,JSON.stringify(r.original))
 for(const row of r.phaseCounts)console.error(JSON.stringify(Object.values(row)))
 console.error('both arms',JSON.stringify(r.byArm))
 for(const v of r.responses)console.error(JSON.stringify(v))
}
