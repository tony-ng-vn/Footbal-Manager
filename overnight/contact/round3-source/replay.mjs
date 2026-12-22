import assert from 'node:assert/strict'
import {from,load,names,lines,save,dist,dir,hash} from './lib.mjs'
const {solver}=await from('contact/step')
const {turf}=await from('feet/feet')
const {interval:stock}=await from('encounter/duel')
const {historical}=await from('encounter/audit')
const {label}=await from('encounter/geometry')
const rows=names.flatMap(n=>lines('timing/frozen/'+n))
const baseline=historical(process.env.P+'/timing/frozen')
const duels=lines('encounter/replay/residual-9868816')
const witness=load('encounter/solver-witness.json')
const active=duels.find(r=>r.name===witness.name)
assert.deepEqual(active.frames.slice(86,88),witness.frames)
assert.deepEqual(active.hits,[witness.first,witness.nextDiagnostic])
const id=r=>r.name??[r.key,r.arm,r.side].join('/')
const path=(r,k)=>r.name?r.frames[k].poses.map((p,i)=>({id:p.id,a:p,b:r.frames[k+1].poses[i],side:r.players[i].config.side})):
 [{id:r.player,side:r.side,a:r.frames[k],b:r.frames[k+1]}]
const output=(x,ns)=>x.map(q=>ns.map(k=>q[k]))
export function replay(r,parts=1,surface='dry',original=false,reverse=false) {
  const {events,interval}=solver({...turf,surface},parts)
  let ball=structuredClone(r.frames[0].ball),stop=null, support=0
  const hits=[], track=[], samples=[]
  for(let k=0;k+1<r.frames.length;k++){
    if(r.intervention && k===r.intervention.tick*6) {
      ball=structuredClone(ball)
      ball.velocity.y+=r.intervention.dv
      ball.spin.x-=r.intervention.dv/.11
    }
    if(original)assert.deepEqual(ball,r.frames[k].ball)
    const paths=path(r,k)
    if(reverse)paths.reverse()
    const res=(original?stock:interval)(k,ball,paths,hits)
    ball=res.ball
    stop=res.stop
    if(!original)for(const s of res.spans) support+=s.support
    track.push(ball)
    if(res.spans.length>1||stop) samples.push({k,pieces:res.spans.map(s=>[s.from,s.to,s.support]),ball})
    if(stop) break
  }
  const old=r.hits??r.impacts
  if(original){
    assert.deepEqual(ball,r.frames.at(-1).ball)
    assert.deepEqual(hits,old)
  }
  const first=hits[0], ref=old[0]
  const shift=first&&ref?(first.time-ref.time)*1e6:null
  const angle=first&&ref?dir(first.outgoing.velocity,ref.outgoing.velocity):null
  return {id:id(r),parts,surface,stop,hits,events,ball,samples,support,shift,angle,track,
    oldCount:old.length,seq:hits.map(label),miss:!first&&!stop}
}
export function witnessTest(parts=1) {
  const {interval,events}=solver(turf,parts)
  const [a,b]=witness.frames
  const hits=[]
  const res=interval(a.k,a.ball,a.poses.map((p,i)=>({id:p.id,a:p,b:b.poses[i]})),hits)
  return {hits,events,res}
}
export function archive(){return [...rows,...duels]}
export function report(parts=1,out){
 const records=[]
 for(const [index,row] of archive().entries()){
  const old=replay(row,1,'dry',true)
  const b=replay(row,parts)
  const reverse=replay(row,parts,'dry',false,true)
  assert.deepEqual(reverse.track,b.track,b.id)
  assert.deepEqual(reverse.hits,b.hits,b.id)
  const fault=row.name?row.invalid:baseline[index].invalid
  if(fault||b.stop||b.hits.length>1||old.hits.length!==b.hits.length||b.angle>1)
    console.log(b.id,old.hits.length,b.seq.map(x=>x.split('/').map(a=>a[0]).join('')).join('-'),b.stop?.reason??'ok',b.stop?.time??'',b.hits.map(h=>+h.time.toFixed(9)),b.shift?.toFixed(3),b.angle?.toFixed(2))
  const {track,...compact}=b
  records.push({...compact,old:old.hits,oldFault:fault,trackHash:hash(track)})
 }
 const one=witnessTest(parts)
 console.log('witness',one.hits.map(h=>[h.player,h.k,h.fraction,h.time,h.gap]),one.res.stop)
 const max=(list,fn)=>Math.max(0,...list.map(x=>Math.abs(fn(x))))
 for(const a of [records.slice(0,42),records.slice(42)]){
   const events=a.flatMap(r=>r.events), hits=a.flatMap(r=>r.hits)
   console.log('rows',a.length,'stops',a.filter(r=>r.stop).length,'hit',a.filter(r=>r.hits.length).length,'miss',a.filter(r=>r.miss).length,'events',events.length,'impacts',hits.length,'max gap',max(hits,h=>h.gap),'max work error',max(events,e=>e.residual??0),'shift us',max(a,r=>r.shift),'direction',max(a,r=>r.angle))
 }
 save(out,{records,one})
}
if(import.meta.main)report(Number(process.argv[2])||1,process.argv[3])
