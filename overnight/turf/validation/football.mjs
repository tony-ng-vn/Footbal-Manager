// Uninstrumented recordings. Emit only the comparison fields after checking
// the digests of the full streams against the frozen initial comparison.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { hash } from 'node:crypto'
import assert from 'node:assert/strict'
const src=pathToFileURL(process.cwd()+'/src/').href
const { match,reference }=await import(src+'eleven/match.ts')
const { play }=await import(src+'small-match/index.ts')
const { RADIUS }=await import(src+'physics/types.ts')
const { TICK_HZ }=await import(src+'types.ts')
const digest=o=>hash('sha256',JSON.stringify(o))
const before=process.argv[2]==='before'
const files=before ? ['../prefixes-before.jsonl','prefix-held-before.jsonl'] : ['prefix-dev.jsonl','prefix-held-after.jsonl']
for(const file of files) for(const row of readFileSync(new URL(file,import.meta.url),'utf8').trim().split('\n').map(JSON.parse)){
  const { seed, players, homeDirection, seconds }=row
  let frames,events
  if (players===6) {
    const replay=play(seed,seconds)
    assert.equal(digest(replay),row.replay)
    ;({frames,events}=replay)
  } else {
    const turns=[]
    const data=[...match({...reference(seed),homeDirection},{seconds,turn:(...args)=>turns.push(args)})]
    frames=data.map(s=>s.frame)
    events=data.flatMap(s=>s.events)
    assert.equal(digest(data),row.samples)
    assert.equal(digest(events),row.orderedEvents)
    assert.equal(digest(turns),row.turns)
  }
  assert.ok(frames.every((f,i)=>f.tick===i))
  console.log(JSON.stringify({seed,players,homeDirection,RADIUS,TICK_HZ,
    ball:frames.map(f=>[f.ball.x,f.ball.y,f.ball.z]),control:frames.map(f=>f.control),score:frames.at(-1).score,
    events:events.map(e=>[e.kind,e.player,e.team,e.action,e.restart,e.time])}))
}
