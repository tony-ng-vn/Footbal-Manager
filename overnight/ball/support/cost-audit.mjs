// Rotate order in a single warm process. Time only stepBall with a private spent set.
import {load,live,save,digest,v,H,D,BR,DT,url,sources,ankles} from './probe.mjs'
import assert from 'node:assert/strict'
const [,,label,...models]=process.argv
const api=await load(models,false)
const {runner,request}=await import(url('research/contact/drills.ts'))
const {rng}=await import(url('src/random.ts'))
const tape=[]
for(const seed of [83167,2201]){
  const before=tape.length
  live(api,'stock','stock',0,(step,args)=>{tape.push(structuredClone(args))},12,seed)
  assert.equal(tape.length-before,1440)
}
const random=rng(9855600)
const elevated=[]
for(let i=0;i<512;i++){
  const p=runner(-.4,0),f={x:0,y:0,phase:0,swing:0,plant:-1}
  const row=i%4,down=.5+2*random(),speed=6+10*random()
  const ball=row===0?{position:v(.075*random(),0,H+.003),velocity:v(0,0,-down),spin:v()}:
    {position:v(speed*.006,D+(random()-.65)*(row===1?.0004:.016),H+(row===1?-.002:row===2?.003:.8)),velocity:v(-speed,0,-down),spin:v(0,0,120*random()-60)}
  elevated.push([ball,[p],[request(p,0)],{start:[f],end:[f],spent:new Set(),ankles:new Map()},0])
}
function play(solve,[q,p,c,feet,...rest]){return solve(q,p,c,{...feet,spent:new Set(feet.spent)},...rest)}
const {at}=await import('./probe.mjs')
const examples=[]
for(const [i,row] of elevated.entries()){
  const a=play(api.info.stock.solve,row),b=play(api.info.chosen.solve,row)
  if(!a.contacts.length||b.contacts.length)continue
  const q=row[0],dist=t=>{const p=at(q,t).position;return Math.hypot(p.x,p.y)-D}
  let l=0,r=DT
  for(let j=0;j<60;j++){
    const a=(l*2+r)/3,b=(l+r*2)/3
    if(dist(a)<dist(b))r=b;else l=a
  }
  examples.push({i,q,t:l,closest:dist(l),incident:dist(a.contacts[0].fraction*DT),original:a.contacts})
}
save(label+'-audit.json',examples)
console.log(examples.map(({i,t,closest,incident})=>({i,t,closest,incident})))
