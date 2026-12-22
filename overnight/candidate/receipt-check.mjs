// Offline proof. No browser, solver, file mutation or Git lookup.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const bytes=name=>readFileSync(new URL(name,import.meta.url))
const read=name=>JSON.parse(bytes(name))
const digest=b=>createHash('sha256').update(b).digest('hex')
const hash=x=>digest(JSON.stringify(x))
const spec=read('episodes.json'), tm=read('time-map.json'), b=read('browser1.json')
const scope=read('scope.json'), audit=read('parity-export.json')
assert.equal(spec.format,'player-lab-episodes-v1')
for(const [name,sha] of Object.entries({
  'Player Lab.html':tm.html, 'Player Lab.mp4':tm.mp4, 'episodes.json':tm.episodes,
  'Player Lab - Original.html':'d87c7d6d46335842d428688d79eef6d2060287ff928a9a036b48e5e3e155dfc8',
  'candidate.patch':scope['candidate.patch'].sha256,
  'candidate-after-joint.patch':scope['candidate-after-joint.patch'].sha256,
})) assert.equal(digest(bytes(name)),sha,name)
assert.equal(scope.base,spec.base)
assert.equal(scope.manifest,spec.jointManifest)
assert.equal(scope.appliedOnce[0].sha256,spec.watchPatch)
assert.equal(b.htmlSha256,tm.html)
assert.equal(b.videoSha256,tm.mp4)
assert.equal(b.closed,true)
assert.deepEqual(b.errors,[])
assert.equal(audit.htmlSha256,tm.html)
assert.equal(b.export.actualEventHash,tm.eventHash)
assert.equal(tm.eventHash,spec.cases[0].joint.eventHash)
assert.equal(b.export.settings,hash(spec.cases[0].input.fixture))
assert.equal(b.samples,tm.frames+b.checks.length)
assert.equal(b.checkedMovieFrames,tm.samples.length)
const all=spec.cases
const reports=['match-prefix-stock01.json','match-prefix-joint01.json'].map(f=>read(f).data)
let events=0,ticks=0
for (const [index,c] of all.entries()) {
  for (const report of reports) {
    assert.equal(report.input,tm.episodes)
    const part=c[report.label], proof=report.proof[index]
    assert.equal(hash(part.events),part.eventHash)
    assert.equal(hash(part.changes),part.coachHash)
    assert.equal(part.eventHash,proof.eventHash)
    assert.equal(part.samples,c.input.lastTick+1)
    assert.equal(part.events.length,proof.events)
    assert.equal(part.streamHash,part.unobservedStreamHash)
    assert.equal(part.samples,proof.n)
    assert.equal(c.input.fixture.seed,proof.seed)
    for(const k of ['coachHash','pathHash','frameHash','streamHash'])
      assert.equal(part[k],proof[k])
    for(const [i,e] of part.events.entries()) if(i) assert.ok(e.time>=part.events[i-1].time)
    events+=part.events.length
    ticks+=part.samples
  }
  for(const key of ['frameHash','streamHash','eventHash']) assert.equal(audit.cases[index][key],c.joint[key])
}
const actual=all[0].joint.events
for (const [index,frame] of tm.samples.entries()) {
  assert.equal(frame[0],index)
  assert.equal(frame[1],index/tm.fps)
  assert.equal(frame[3],Math.floor(frame[2]*tm.hz+1e-8))
  assert.equal(frame[5],actual.findLastIndex(e=>e.time<=frame[2]))
}
for(const s of tm.sections) for(const p of s.events) {
  assert.deepEqual(p.event,actual[p.index])
  assert.equal(p.firstFilmFrameAtOrAfter,tm.samples.findIndex(r=>r[0]>=s.firstFrame&&r[2]>=p.event.time))
}
console.log('Verified ticks and ordered events in the eight independent receipts',ticks,events)
console.log('Film samples and exact incident links',tm.samples.length,tm.sections.reduce((n,s)=>n+s.events.length,0))
for (const section of tm.sections) console.log('Shot',section.index,section.events.map(e=>[e.index,e.firstFilmFrameAtOrAfter,e.movieSecond]))
for (const c of all) {
  console.log(c.input.seed,c.input.variation,'original',c.original.events.length,'joint',c.joint.events.length)
  console.log('receptions',c.joint.receptions.map(p=>[p.receiver,p.contact,p.gapM,p.lossConfirmed]))
  if(c.input.seed===83167) for (const type of ['original','joint']) {
    const side=c[type]
    console.log(type,'Blue 8',side.receptions.filter(p=>p.receiver==='home-8').map(p=>side.events[p.contact].time))
    console.log(type,'after 214',side.events.filter(e=>e.time>=10.7&&e.time<=11.2).map(e=>[e.player,e.kind,e.action,e.time,e.decisionTick]))
  }
}
console.log('First opening contact offsets',all[0].joint.contacts.filter(p=>[8,9,13,14,15,16].includes(p.event)))
for (const v of read('continuity.json').decisions) console.log([v.id,v.tick,v.atEvent??'-',v.request.action,v.request.swing,v.private.sight.kind,v.private.sight.age??'-',v.replay.nearest.id,v.replay.nearest.gap,v.replay.nearest.visible].join(' '))
console.log('Verified original, candidate, saved film, time map, independent hashes and both patches.')
