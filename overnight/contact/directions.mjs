import {from,save,lines} from './lib.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {lanes} from './compare.mjs'
import {effect} from './effect.mjs'
const {run}=await from('timing/trial')
const {duel}=await from('encounter/duel')
const dir=process.argv[2]
const exhaustive=process.argv.includes('--all-down')
let report=[]
for(const [kind,groups] of [['timing',['controls','validation','final','broad']],['encounter',['validation','broad','return','open']]]){
 let first=0
 const part=[]
 for(const group of groups){
  const rows=JSON.parse(gunzipSync(readFileSync(dir+'/'+kind+'-'+group+'.json.gz'))).rows
  const original=lines(kind+'/frozen/'+group)
  for(const [i,row] of rows.entries())for(const [arm,r] of Object.entries(row.arms)){
    if(!r.d.matched)continue
    first++
    const v=r.d.deltas[0]
    if(!(v.deg>1||v.forwardChange||Math.abs(v.us)>100||r.now.ledger?.press||exhaustive&&r.old.hits[0].exit.z<0))continue
    const spec=kind==='timing'?{start:original[i].input}:original[i].spec
    const actors=lanes(kind==='timing'?'solo':group,spec)[arm]
    const trial=kind==='timing'?run(spec.start,arm).trial:duel(spec.start,actors)
    const h=trial.hits[0]
    const x=effect(h,actors.find(a=>a.id===h.player),r)
    part.push({kind,group,key:row.key,side:row.side,arm,oldClean:r.old.clean,clean:r.now.clean,oldCredit:r.old.A?.credit||r.old.B?.credit,
     pressure:r.now.ledger?.press||0,...x})
  }
 }
 report.push(...part)
 const count=f=>part.filter(f).length
 for(const screen of [false,true]){
  const subset=part.filter(x=>!screen||x.oldClean&&x.clean)
  const n=f=>subset.filter(f).length
  console.log(kind,'common clean only',screen,'matching all',first,'inspected',subset.length,'rawAngle',n(x=>x.rawDeg>1),'postAngle',n(x=>x.deg>1),
   'rawForwardLost',n(x=>x.raw&&!x.candidate),'rawGained',n(x=>!x.raw&&x.candidate),
   'postLost',n(x=>x.post&&!x.candidate),'postGained',n(x=>!x.post&&x.candidate),
   'maxPostAngle',Math.max(0,...subset.map(x=>x.deg)),'maxVz',Math.max(0,...subset.map(x=>Math.abs(x.vertical))))
 }
}
save(dir+(exhaustive?'/all-down.json.gz':'/directions.json.gz'),report)
