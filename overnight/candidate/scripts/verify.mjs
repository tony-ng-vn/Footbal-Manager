// Run only on the locally built HTML. No browser or renderer required.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { session } from './record.ts'
import { cueAt, chapters, timeAt } from './cues.ts'
import { collector, hash } from './evidence.mjs'
import { impulse } from '../integration/passage.ts'
import { opening } from '../integration/recording.ts'
import { fixtureAt } from './fixtures.ts'
import { TICK_HZ as hz } from '../../../src/types.ts'

const [htmlFile,episodeFile]=process.argv.slice(2)
const html=readFileSync(htmlFile,'utf8')
const episodes=JSON.parse(readFileSync(episodeFile))
const scripts=[...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)]
assert.equal(scripts.length,1)
const code=scripts[0][1]
assert.ok(html.includes("default-src 'none'") && html.includes("connect-src data:"))
assert.doesNotMatch(html.split('<script type="module">')[0],/\s(?:src|href)="(?!#)/i)
assert.doesNotMatch(html,/\/Users\/|\/private\/tmp\/|\/motion\/actions.bin/)
const motion=readFileSync('public/motion/actions.bin')
assert.ok(code.includes('data:application/octet-stream;base64,'+motion.toString('base64')))
const packed=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const data=[]
for (const [i,row] of episodes.cases.entries()) {
  const { input,joint }=row
  const audit=collector()
  const live=packed.session(i,audit.observe)
  const source=session(i)
  const auth=audit.finish()
  for (const name of ['eventHash','frameHash','pathHash','coachHash','streamHash'])
    assert.equal(auth[name],joint[name],name+' in inline module, '+i)
  assert.equal(auth.streamHash,joint.unobservedStreamHash)
  assert.deepEqual(input.fixture,live.config)
  assert.deepEqual(input.fixture,fixtureAt(i))
  const r=live.replay
  assert.equal(hash(r),joint.replayHash)
  assert.equal(hash(source.replay),joint.replayHash)
  assert.equal(hash(chapters(source)),hash(packed.chapters(live)))
  const cut=opening(fixtureAt(i))
  const watch=hash(cut)
  assert.equal(hash(r.events.slice(0,cut.events.length)),hash(cut.events))
  for (let k=0;k<cut.frames.length;k++) {
    const { beliefs, ...picture }=r.frames[k]
    assert.equal(hash({ ...picture, beliefs:beliefs.map(({visibleRivals,announced,...eye})=>eye) }),hash(cut.frames[k]))
    assert.equal(hash(r.requests[k]),hash(cut.requests[k]))
  }
  assert.equal(hash(r.turns.slice(0,cut.end*18)),hash(cut.turns.slice(0,cut.end*18)))
  let cues=0,poses=0,largest=0,without=0,stale=0,seen=0,notice=0,edge=0
  const poseHash=createHash('sha256')
  const times=Array.from({length:r.end*4+1},(_,k)=>k/4)
  const hits=r.events.filter(impulse)
  for (const at of [...times,...hits.map(timeAt),...hits.map(timeAt).reverse()]) {
    const pose=live.reel.pose(at)
    const value=JSON.stringify(pose)
    assert.ok(value===JSON.stringify(source.reel.pose(at)),'Pose mismatch '+i+' '+at)
    poseHash.update(value)
    poses++
  }
  for (const [n,e] of r.events.entries()) {
    if (!impulse(e)) continue
    const at=timeAt(e)
    const p=live.reel.pose(at).ball
    const err=Math.hypot(p.x-e.position.x,p.y-e.position.y)
    largest=Math.max(largest,err)
    assert.ok(err<1e-7,'Ball at event '+i+' '+n+' differs by '+err)
    const cue=packed.cueAt(r,e.player,at,n)
    assert.equal(cue.tick,e.decisionTick)
    assert.equal(cue.latest,n)
    assert.equal(cue.next,n===r.events.length-1 ? undefined : n+1)
    assert.equal(cue.request.action,e.action)
    if(at>0 && at<r.end) {
      assert.ok(packed.cueAt(r,e.player,at-1e-7).latest<n)
      assert.ok(packed.cueAt(r,e.player,at+1e-7).latest>=n)
      edge+=2
    }
  }
  for (const [t,f] of r.frames.entries()) for (const [j,p] of f.players.entries()) {
    const at=t===r.end?t:t+.75
    const c=packed.cueAt(r,p.id,at)
    assert.equal(c.tick,t)
    assert.equal(c.gaze,f.beliefs[j].gaze)
    assert.equal(c.request,r.requests[t][j])
    const sensor=f.beliefs[j].ball
    if (!sensor) {
      assert.equal(c.sight.kind,'unknown')
      assert.equal(c.sight.point,undefined)
      without++
    } else {
      const prev=t-Math.round(sensor.age*hz)
      assert.equal(c.sight.sourceTick,prev)
      if (r.frames[prev].restart) {
        assert.equal(c.sight.kind,'announced')
        assert.equal(c.sight.point,undefined)
        notice++
      } else {
        const last=r.frames[prev].ball
        assert.equal(c.sight.kind,sensor.age?'last':'seen')
        assert.deepEqual(c.sight.point,{x:last.x,y:last.y})
        if (sensor.age) stale++
        else seen++
      }
    }
    if (t%10===0) assert.equal(hash(c),hash(cueAt(source.replay,p.id,at)))
    cues++
  }
  const altered=structuredClone(r.events)
  altered[1].time+=.000001
  assert.notEqual(hash(altered),joint.eventHash)
  assert.equal(hash(r),joint.replayHash,'Seeking changed the recording')
  data.push({seed:input.seed,variation:input.variation,seconds:input.seconds,events:r.events.length,
    samples:auth.samples,frameHash:auth.frameHash,streamHash:auth.streamHash,eventHash:auth.eventHash,
    watchFirst400:watch,poses,poseHash:poseHash.digest('hex'),hits:hits.length,maxBallErrorM:largest,
    aroundContacts:edge,cues,seen,stale,announcements:notice,missing:without,negativeControl:'one microsecond detected'})
}
console.log(JSON.stringify({node:process.version,motionBytes:motion.length,
  htmlSha256:createHash('sha256').update(html).digest('hex'),cases:data},null,2))
