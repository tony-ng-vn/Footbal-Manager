// Rotate order in a single warm process. Time only stepBall with a private spent set.
import {load,live,save,digest,v,H,D,BR,DT,url,sources,ankles} from './probe.mjs'
import assert from 'node:assert/strict'
const [,,label,...models]=process.argv
const api=await load(models,false)
const {runner,request}=await import(url('research/contact/drills.ts'))
const {rng}=await import(url('src/random.ts'))
const random=rng(9871350)
const elevated=[]
for(let i=0;i<512;i++){
  const p=runner(-.4,0),f={x:0,y:0,phase:0,swing:0,plant:-1}
  const row=i%4,down=.5+2*random(),speed=6+10*random()
  const ball=row===0?{position:v(.075*random(),0,H+.003),velocity:v(0,0,-down),spin:v()}:
    {position:v(speed*.006,row===1?.18+(random()-.4)*.024:row===2?.075+random()*.08:.195+random()*.025,H+(row===1?-.04:row===2?.003:.8)),velocity:v(-speed,0,-down),spin:v(0,0,120*random()-60)}
  elevated.push([ball,[p],[request(p,0)],{start:[f],end:[f],spent:new Set(),ankles:new Map()},0])
}
import {oracle,saveRaw} from './controls.mjs'
const rows=[]
for(const [i,args] of elevated.entries()){
 const [q,p,c,f]=args
 const {ref,hit}=oracle(q,f.start[0],f.end[0],192)
 const labels=models.map(name=>{const out=api.info[name].solve(...structuredClone(args));return {name,hit:!!out.contacts.length,u:out.contacts[0]?.fraction}})
 rows.push({i,q,ref,hit,labels})
}
for(const name of models){
 const expected=rows.filter(t=>t.hit).length
 const isHit=t=>t.labels.find(l=>l.name===name).hit
 console.log(name,expected,rows.filter(isHit).length,rows.filter(t=>!t.hit&&isHit(t)).length,rows.filter(t=>t.hit&&!isHit(t)).length)
}
saveRaw(label+'-timed-oracle',rows)
