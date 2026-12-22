// Local verifier for the saved data. Run from the assigned checkout via run.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const root=pathToFileURL(process.cwd()+'/')
const source=x=>import(new URL(x,root))
const timing=x=>source('research/phase1/timing/'+x+'.mjs')
const out=process.env.O+'/frozen'
const {readGroup,gate,groups}=await timing('gate')
const {evaluate}=await timing('study')
const {events,trajectory}=await timing('export')
const {arms}=await timing('trial')
const {firstBootCrossing}=await source('src/body/controller.ts')
const {advance}=await source('src/physics/motion.ts')
const {impact}=await source('src/physics/strike.ts')
const {DT,RADIUS}=await source('src/physics/types.ts')
const {incoming}=await source('research/phase1/feet/feet.mjs')
const hash=val=>createHash('sha256').update(JSON.stringify(val)).digest('hex')
const same=(a,b,tag)=>assert.equal(hash(a),hash(b),tag)
const jsonl=name=>gunzipSync(readFileSync(out+'/'+name+'.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x))
const mode=process.argv[2]
if(groups.includes(mode)){
  const saved=readGroup(out,mode)
  const fresh=evaluate(mode,true)
  // readGroup and evaluate return their two keys in opposite orders.
  // Compare the two actual files and the decoded payloads separately.
  same(saved.summary,fresh.summary,'summary')
  same(saved.rows,fresh.rows,'rows')
  assert.ok(readFileSync(out+'/'+mode+'.json','utf8')===JSON.stringify(fresh.summary,null,2)+'\n')
  assert.ok(gunzipSync(readFileSync(out+'/'+mode+'.jsonl.gz')).toString()===
    fresh.rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
  console.log(mode,saved.rows.length,'paired rows',saved.summary.exact,'repeated arms. Summary and rows identical',saved.summary.digest)
} else {
  assert.ok(mode==='port' || mode==='edges')
  const name=mode==='port'?'segments':'edge-segments'
  const streams=jsonl('events'), segments=jsonl(name)
  const manifest=JSON.parse(readFileSync(out+'/'+name+'.json'))
  if(mode==='port') assert.equal(manifest.events,streams.length)
  assert.equal(manifest.recordings,segments.length)
  const ids=new Map()
  let i=0,orders=0,contacts=0,timed=0,go=0,recovered=0,misses=0
  for(const group of groups) for (const row of readGroup(out,group).rows){
    ids.set([group,row.key,row.side].join('/'),row)
    for(const arm of arms){
      const r=row[arm], expected=events(row,arm), actual=streams.slice(i,i+expected.length)
      same(actual,expected,'event sequence')
      assert.ok(actual.every((e,j)=>!j||e.time>=actual[j-1].time))
      assert.equal(actual.filter(e=>e.kind==='request exit').length,1)
      assert.equal(actual.filter(e=>e.kind==='end').length,1)
      assert.equal(actual.filter(e=>e.kind.includes('impact')).length,r.extra.length+Number(!!r.first))
      for(const e of actual.filter(e=>e.kind.includes('impact'))){
        const h=e.data
        assert.equal(h.tick*6+h.substep,h.k)
        assert.equal(e.time,(h.k+h.fraction)*DT)
        assert.equal(h.player,r.player)
        assert.ok(h.fraction>=0 && h.fraction<=1)
        timed++
      }
      if (r.went) go++
      if (!r.first) misses++
      if (r.recovery.next) recovered++
      if (r.credit){
        const h=r.first
        assert.ok(r.launched && r.active && h.side===r.side && h.part==='toe')
        assert.ok(h.at.x>=3&&r.rootSpeed>=1&&h.incomingSpeed>=.5)
        assert.ok(h.outgoing.x>=3&&h.outgoing.x>Math.abs(h.outgoing.y)&&h.closing>0)
        assert.ok(Math.abs(h.gapMm)<2 && Math.abs(h.time-r.exit.time-.55)<=8*DT)
        assert.ok(r.support.anchored && r.support.rig.through && r.support.rig.contactMm<=5)
        assert.ok(!r.extra.length||r.extra[0].time-h.time>.1)
        assert.ok(r.recovery.travel>=.5&&r.recovery.minSpeed>0)
      }
      orders++;i+=expected.length
    }
  }
  assert.equal(i,streams.length)
  let steps=0, freeRuns=0
  for(const [j,s] of segments.entries()){
    const row=ids.get([s.group,s.key,s.side].join('/'))
    same(s,trajectory(row,s.arm),'exact future recording')
    assert.equal(s.frames.length,manifest.index[j].frames)
    assert.equal(s.impacts.length,manifest.index[j].impacts)
    assert.deepEqual(s.order,['Left','Right'])
    assert.ok(s.dt===DT && s.substeps===6)
    let ball=incoming(row.input), idx=0
    for(const [k,a] of s.frames.entries()){
      if(s.intervention && k===s.intervention.tick*s.substeps){
        same(ball.position,s.intervention.position,'intervention centre unchanged')
        ball.velocity.y+=s.intervention.dv
        ball.spin.x-=s.intervention.dv/RADIUS
      }
      same(ball,a.ball,'ball at '+k)
      for(const foot of a.boots) if(foot.plant!==null) assert.ok(s.anchors[foot.plant])
      if(k+1===s.frames.length) break
      const b=s.frames[k+1],free=structuredClone(ball)
      advance(free,s.turf)
      const crossing=firstBootCrossing(ball.position,free.position,a.boots,b.boots)
      if(!crossing) ball=free
      else {
        const {fraction,side,part,normal,velocity}=crossing
        advance(ball,s.turf,fraction*DT)
        const incident=structuredClone(ball)
        if(impact(ball,velocity,normal)){
          const h=s.impacts[idx++]
          assert.equal(h.k,k)
          assert.equal(h.side,side)
          assert.equal(h.part,part)
          assert.equal(h.fraction,fraction)
          same(velocity,h.velocity,'velocity')
          same(normal,h.normal,'normal')
          same(incident,h.incident,'incident')
          same(ball,h.outgoing,'outgoing and spin')
          contacts++
        }
        advance(ball,s.turf,(1-fraction)*DT)
      }
      steps++
    }
    assert.equal(idx,s.impacts.length)
    if(idx===0) freeRuns++
  }
  same(gate(out),JSON.parse(readFileSync(process.env.O+'/gate.json')),'gate')
  console.log({orders,go,misses,recovered,events:i,timed,segments:segments.length,steps,freeRuns,contacts})
  console.log('All named starts, emitted events, technical gates, motion recordings, intervals, impacts and remainders verified.')
}
