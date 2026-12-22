import { readFileSync as read } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { session } from './record.ts'
import { chapters, cueAt, timeAt } from './cues.ts'
import { shots } from '../watch/film.mjs'
import { hash } from './evidence.mjs'
import { TICK_HZ as hz } from '../../../src/types.ts'
const [dir, attempt='1']=process.argv.slice(2)
const file=f=>read(join(dir,f))
const sha=f=>createHash('sha256').update(file(f)).digest('hex')
const report=JSON.parse(file('browser'+attempt+'.json'))
const { movie }=report
assert.equal(report.videoSha256,sha('Player Lab.mp4'))
assert.equal(report.htmlSha256,sha('Player Lab.html'))
assert.equal(report.closed,true)
const lab=session(),r=lab.replay,stories=chapters(lab)
const {eventHash}=JSON.parse(file('episodes.json')).cases[0].joint
assert.equal(hash(r.events),eventHash)
assert.equal(report.export.actualEventHash,eventHash)
assert.deepEqual(shots(lab.plays),movie.plan)
const { fps }=movie
const frames=[]
const sections=movie.plan.map((shot,n)=>{
  const c=stories[shot.passage], first=frames.length
  assert.equal(shot.player,c.player)
  for (let i=1;i<=shot.frames;i++) {
    const at=shot.start+i*shot.rate*hz/fps
    const cue=cueAt(r,c.player,at)
    const active=c.marks.findLastIndex(m=>m.at<=at)
    frames.push([frames.length,frames.length/fps,at/hz,cue.tick,active,cue.latest])
  }
  const last=frames.length-1
  const firstAt=frames[first][2],lastAt=frames[last][2]
  const events=r.events.flatMap((e,index)=>{
    const t=timeAt(e)
    if (t<=shot.start || t>shot.end) return []
    const shown=frames.find(f=>f[0]>=first && f[2]>=e.time)
    assert.ok(shown)
    return [{index,event:e,firstFilmFrameAtOrAfter:shown[0],movieSecond:shown[1],matchSecond:shown[2],latestAtThatFrame:shown[5]}]
  })
  return { index:n, ...shot, mode:n?'Inspect':'Watch', camera:n===2?'Close':'Follow',
    movieStart:first/fps,movieEndExclusive:(last+1)/fps,firstFrame:first,lastFrame:last,firstAt,lastAt,marks:c.marks,events }
})
assert.equal(frames.length,movie.frames)
const take=r.events.indexOf(lab.plays[1].loss.take)
const takeFrames=sections.flatMap(s=>s.events).filter(e=>e.index===take)
assert.equal(takeFrames.length,2)
assert.ok(takeFrames.every(e=>e.latestAtThatFrame===take+1))
console.log(JSON.stringify({format:'player-lab-time-map-v1',fps,seed:r.seed,hz,frames:frames.length,
  html:report.htmlSha256,mp4:report.videoSha256,episodes:sha('episodes.json'),eventHash,
  sampling:'Indices start at zero. Each shot begins one presentation step after start. Match time is in seconds. Use exact HTML marks between video frames.',
  sections, frameColumns:['index','movieSeconds','matchSeconds','decisionTick','activeMarkIndex','latestEventIndex'], samples:frames},null,2))
