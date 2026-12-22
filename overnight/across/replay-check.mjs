import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
// Use the archived pure time reader unmodified, in memory only.
// Verify both the source container and the exact reviewed module before import.
const base=process.env.A
const read=x=>readFileSync(base+'/'+x)
const hash=x=>createHash('sha256').update(x).digest('hex')
const patch=read('../encounter/encounter-increment.patch')
assert.equal(hash(patch),'b059f8bdb6217241766073ed432c9ebe0e73bbc2ef2f57a0d2e439d9ac35468c')
const section=patch.toString().split('+++ b/research/phase1/encounter/seek.mjs\n')[1].split('\ndiff --git ')[0]
const lines=section.split('\n').slice(1).filter(x=>x.startsWith('+')).map(x=>x.slice(1))
const source=lines.join('\n')+'\n'
assert.equal(hash(source),'61631564185cdca7e764700a05a10ff5583eb841e43dcc4659e9393a8828e73a')
assert.equal(lines.length,53)
const {seek}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const index=['index','lift-index'].flatMap(x=>JSON.parse(read('replay/'+x+'.json')).manifest)
const count={clips:0,frames:0,events:0,excludedEvents:0,cutoffs:0,anchorFrames:0,seen:0,decisions:0,paired:0}
const times=new Set(),ids=new Set()
const eps=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b)
for(const file of ['examples','second','fresh','lift']){
 const data=gunzipSync(read('replay/'+file+'.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x))
 for(const [j,c] of data.entries()){
  const ref=index.find(t=>t.bundle===file&&t.line===j+1)
  assert.equal(c.name,ref.name)
  assert.equal(c.measure.path,ref.path)
  assert.equal(c.players.length,1)
  assert.equal(c.duration,2)
  assert.equal(c.frames.length,241)
  assert.equal(c.frames[0].poses[0].id,c.players[0].config.id)
  assert.ok(!ids.has(c.name))
  ids.add(c.name)
  const p=c.players[0],side=p.config.side
  assert.equal(p.observations.length,40)
  assert.equal(c.hits.length,ref.events.length)
  assert.ok(c.rejected.length===0)
  const passive=data.find(x=>x.name===c.name.slice(0,c.name.lastIndexOf('/')+1)+'stride')
  assert.ok(passive)
  assert.deepEqual(c.start,passive.start)
  assert.deepEqual(c.frames[0].ball,passive.frames[0].ball)
  count.paired+=Number(c!==passive)
  for(let k=240;k>=0;k--){
   const t=k/120,v=seek(c,t,true),f=c.frames[k],a=f.poses[0],b=v.poses[0]
   assert.equal(v.k,k)
   assert.equal(f.k,k)
   assert.equal(b.phase,a.phase)
   assert.equal(b.x,passive.frames[k].poses[0].x)
   assert.equal(b.phase,passive.frames[k].poses[0].phase)
   assert.equal(v.diagnostic,!!c.invalid&&t>=c.credibleUntil)
   if(!c.hits.some(h=>h.k===k&&h.fraction===0))assert.deepEqual(v.ball,f.ball)
   for (const [i,u] of a.boots.entries()){
    assert.deepEqual(b.boots[i].toe,u.toe)
    assert.deepEqual(b.boots[i].heel,u.heel)
    if(u.plant!==null){assert.equal(b.boots[i].plant,p.anchors[u.plant]);count.anchorFrames++}
   }
   count.frames++
  }
  for(const o of p.observations){
   const s=o.sighting
   if(!s)continue
   assert.deepEqual(Object.keys(s).sort(),['age','x','y'])
   const f=c.frames[Math.round((o.time-s.age)*120)]
   eps(s.x,f.ball.position.x);eps(s.y,f.ball.position.y)
   count.seen++
  }
  for(const d of p.decisions){
   assert.equal(d.tick*6,Math.round(d.time*120))
   assert.ok(d.time<=p.exit.time)
   const v=seek(c,d.time,true)
   eps(v.poses[0].phase,d.phase)
   assert.deepEqual(v.sight[0].sighting,d.sighting)
   count.decisions++
  }
  if(c.invalid){
   assert.throws(()=>seek(c,c.credibleUntil+1e-8),RangeError)
   assert.ok(seek(c,c.credibleUntil,true).diagnostic)
   count.cutoffs++
  }
  for(const [n,h] of c.hits.entries()){
   const x=seek(c,h.time,true)
   assert.deepEqual(x.ball,h.outgoing)
   eps(x.poses[0].phase,ref.events[n].phase)
   eps(x.poses[0].x,ref.events[n].x)
   eps(h.time,(h.k+h.fraction)/120)
   assert.equal(h.tick*6+h.substep,h.k)
   const boot=x.poses[0].boots[h.side==='Right'?1:0][h.part]
   const v=h.incident.position
   eps(Math.hypot(v.x-boot.x,v.y-boot.y,v.z+.11-boot.z)-.165,h.gap)
   for(const axis of 'xyz')eps((h.end[axis]-h.start[axis])*120,h.velocity[axis])
   eps(x.centre[0],v.x);eps(x.centre[1],v.z+.11);eps(x.centre[2],v.y)
   if(h.time>c.credibleUntil){
    assert.throws(()=>seek(c,h.time),RangeError)
    count.excludedEvents++
   }
   count.events++
  }
  count.clips++
 }
}
assert.equal(count.clips,index.length)
console.log('Unchanged 53-line encounter time reader',hash(source))
console.log('All recording endpoints in reverse, exact impact seeks, anchor identity, paired stride, observations and validity limits passed.')
console.log(count)
