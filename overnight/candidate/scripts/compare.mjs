import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { hash, identity } from './evidence.mjs'
import { impulse } from '../integration/passage.ts'

const input = file => JSON.parse(readFileSync(file))
function first(a, b, key) {
  const n = Math.max(a.length, b.length)
  for (let i = 0; i < n; i++)
    if (JSON.stringify(key(a[i])) !== JSON.stringify(key(b[i]))) return { index:i, original:a[i] ?? null, joint:b[i] ?? null }
  return null
}
const ids = x => x && [x.kind,x.player,x.action]
function side(row) {
  const { input, full, ...data } = row.summary
  return data
}
export function compare(before,after) {
  const input = after.summary.input
  assert.deepEqual(input,before.summary.input)
  const original = side(before), joint = side(after)
  for (const r of [original,joint]) {
    assert.equal(r.eventHash,hash(r.events))
    assert.equal(r.streamHash,r.unobservedStreamHash)
  }
  return { input, original, joint, differences:{
    firstFrame:first(before.ticks,after.ticks,x=>x)?.index ?? null,
    firstEvent:first(original.events,joint.events,x=>x),
    firstIdentity:first(original.events,joint.events,identity),
    firstContactIdentity:first(original.events.filter(impulse),joint.events.filter(impulse),ids),
  } }
}

if (import.meta.main) {
  const [, , destination, ...files] = process.argv
  assert.ok(files.length && files.length % 2 === 0)
  const cases = []
  for (let j=0;j<files.length;j+=2) {
    const a=input(files[j]),b=input(files[j+1])
    assert.equal(a.length,b.length)
    for (let i=0;i<a.length;i++) {
      const c=compare(a[i],b[i])
      cases.push(c)
      const {firstFrame,firstEvent,firstIdentity,firstContactIdentity}=c.differences
      console.log(c.input.seed, c.input.variation, 'first frame',firstFrame,'first event',firstEvent?.index,
        'first identity',firstIdentity?.index,'first contact identity',firstContactIdentity?.index)
      for(const r of [c.original,c.joint]) console.log(r.events.length,'events',
        r.events.flatMap((e,k)=>e.time>=(c.input.seconds===50?43:12.5)&&e.time<=(c.input.seconds===50?46:15)?[[k,e.time,...ids(e)]]:[]))
    }
  }
  const data = { format:'player-lab-episodes-v1', base:'fa0d8af952a83b95c6d4e3617247448be6d6aa90',
    watchPatch:'652e701f2a6922cc0457d1ac800e6b11d3c6c68b14c58df4de38a34cb802d4b2',
    jointManifest:'598770378ebaa22fd39c215e9191facd3ae9bc2c350139e7dcc72687f99f6c18',
    node:process.version, units:'seconds, metres, radians. All event, player and tick indices start at zero.',
    hashes:{algorithm:'SHA-256 of UTF-8 bytes. Use Node JSON.stringify without whitespace or final newline except as specified.',
      eventHash:'JSON.stringify(events), chronological, all fields in published order.',
      frameHash:'For each sample append JSON.stringify([period,halfEnd,frame,frameHits]) plus LF, starting with tick 0, including lastTick.',
      streamHash:'For each raw sample append JSON.stringify(sample) plus LF, including events and changes.',
      unobservedStreamHash:'streamHash from an independent match(fixture,{seconds}) call without read hooks.',
      replayHash:'JSON.stringify(record(fixture,seconds)), including private sight, ordered requests, poses and turns.',
      pathHash:'JSON array of [seconds,ball.x,ball.y,...players.flatMap(p=>[p.x,p.y])] at live whole seconds.',
      coachHash:'JSON.stringify(changes) in order.'},
    cases }
  writeFileSync(destination,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
}
