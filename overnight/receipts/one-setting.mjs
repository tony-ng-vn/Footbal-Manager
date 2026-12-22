// Compare one actual manager value while every other match input stays fixed.
import {match, reference} from './src/eleven/match.ts'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
function sha(a){return createHash('sha256').update(JSON.stringify(a)).digest('hex')}
function equal(a,b){return JSON.stringify(a)===JSON.stringify(b)}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const motor=i=>[i.target.x,i.target.y,i.facing,i.swing]
const physical=e=>e.kind==='touch'||e.kind==='strike'
const signature=e=>e&&[e.kind,e.player,e.action].join('/')
function run(seed,team,key,copy=false,doObserve=true){
 const f=reference(seed),before=structuredClone(f)
 if(key!==null)f.teams[team].plan[key]=before.teams[copy?team:1-team].plan[key]
 if(key!==null&&!copy){
  assert.notEqual(f.teams[team].plan[key],before.teams[team].plan[key])
  const b=structuredClone(f)
  b.teams[team].plan[key]=before.teams[team].plan[key]
  assert.deepEqual(b,before)
 }else assert.deepEqual(f,before)
 const frames=[],events=[],changes=[],sensor=[],stream=createHash('sha256'),start=sha(f)
 function observe(b,i){
  if(b.tick>400)return
  const bucket=(sensor[b.tick]??={})
  assert.equal(bucket[b.self.id],undefined)
  // Hash the actual private view immediately. The observer cannot change it.
  bucket[b.self.id]={input:sha(b),ball:b.ball?{...b.ball}:null,gaze:b.gaze,
   opponents:b.others.filter(u=>u.team!==b.self.team).map(o=>[o.id,o.x,o.y,o.age]),act:i.action}
 }
 for(const item of match(f,{seconds:24,observe:doObserve?observe:undefined})){
  const x=item.frame
  assert.equal(x.tick,frames.length)
  stream.update(JSON.stringify(item))
  frames.push(x);events.push(...item.events);changes.push(...item.changes)
 }
 assert.equal(frames.length,481)
 if(doObserve){
  for(let j=0;j<=400;j++){
   assert.equal(Object.keys(sensor[j]).length,22)
   if(j===0||j===1)for(const [k,p] of frames[j].players.entries())assert.equal(sensor[j][p.id].act,frames[j].intents[k].action)
  }
 }
 return {seed,frames,events,sensor,changes,hash:stream.digest('hex'),start,team,key,old:key?before.teams[team].plan[key]:null,val:key?f.teams[team].plan[key]:null}
}
function compare(a,b){
 const {team,key}=b
 assert.deepEqual(a.frames[0].players,b.frames[0].players)
 assert.deepEqual(a.frames[0].ball,b.frames[0].ball)
 let firstRequest=null,firstLabel=null,firstBody=null,firstBall=null,firstFrame=null,closed=null
 for(let j=0;j<=400;j++){
  const A=a.frames[j],B=b.frames[j]
  if(firstFrame===null&&!equal(A,B))firstFrame=j
  if(firstBall===null&&dist(A.ball,B.ball)>1e-8)firstBall=j
  if(firstBody===null&&A.players.some((p,k)=>dist(p,B.players[k])>1e-8))firstBody=j
  if(firstLabel===null)for(const [k,q] of A.intents.entries())if(q.action!==B.intents[k].action){firstLabel=j;break}
  if(firstRequest!==null)continue
  const actors=[]
  for(let k=0;k<22;k++){
   const u=A.intents[k],v=B.intents[k]
   if(equal(motor(u),motor(v)))continue
   let p=A.players[k];const obs=a.sensor[j][p.id],other=b.sensor[j][p.id]
   assert.deepEqual(p,B.players[k]);assert.equal(obs.input,other.input)
   assert.equal(p.team,team)
   const movement=[1,4,10,20].map(t=>({ms:50*t,between:dist(a.frames[j+t].players[k],b.frames[j+t].players[k]),ball:dist(a.frames[j+t].ball,b.frames[j+t].ball)}))
   actors.push({id:p.id,p,obs,otherAction:other.act,u,v,waypoint:dist(u.target,v.target),angle:Math.abs(Math.atan2(Math.sin(u.facing-v.facing),Math.cos(u.facing-v.facing))),movement})
  }
  if(!actors.length)continue
  assert.equal(firstBody,null);assert.equal(firstBall,null)
  const cutoff=j/20
  const old=e=>e.time<cutoff-1e-9||e.decisionTick!==undefined&&e.decisionTick<j
  const before=a.events.filter(old);assert.deepEqual(before,b.events.filter(old))
  const next=e=>!old(e)&&e.time<=cutoff+4&&physical(e)
  const after=r=>r.events.filter(next)
  const pa=after(a),pb=after(b)
  const own=e=>actors.some(r=>r.id===e.player)
  const index=Array.from({length:Math.max(pa.length,pb.length)},(_,i)=>i).find(i=>signature(pa[i])!==signature(pb[i]))
  const first=e=>e??null
  firstRequest={tick:j,second:cutoff,actors,ball:A.ball,previous:before.at(-1)??null,prefix:sha(before),
    priorEvents:before.length,next:[first(pa[0]),first(pb[0])],own:[first(pa.find(own)),first(pb.find(own))],
    firstDiff:index===undefined?null:{index,a:first(pa[index]),b:first(pb[index])},
    nextDifferent:signature(pa[0])!==signature(pb[0]),eventCounts:[pa.length,pb.length]}
 }
 return {key,team,initial:b.start,from:b.old,to:b.val,stream:b.hash,changed:b.hash!==a.hash,
  firstFrame,firstLabel,firstBody,firstBall,firstRequest}
}
function trial(seed){
 const a=run(seed,0,null)
 const sham=run(seed,0,'press',true,false);assert.equal(sham.start,a.start)
 assert.equal(sham.hash,a.hash)
 const clean=run(seed,0,null,false,false);assert.equal(clean.hash,a.hash)
 const panel=[]
 for(const side of [0,1])for(const key of ['press','direct']){
  let b=run(seed,side,key)
  panel.push(compare(a,b))
 }
 return {seed,reference:a.hash,sham:sham.hash,repeat:clean.hash,base:a.start,panel}
}
const results=process.argv.slice(2).map(Number).map(seed=>{assert.ok(seed===83167||(seed>=9898000&&seed<=9898031));return trial(seed)})
writeFileSync('single.json',JSON.stringify(results),{flag:'wx'})
console.log('matched',results.length,'requests',results.flatMap(r=>r.panel).filter(q=>q.firstRequest).length)
