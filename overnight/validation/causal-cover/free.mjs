import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {P,K}=process.env
const {reference,record,read,digest}=await import(K+'/game.ts')
const {branch}=await import(K+'/free.ts')
const {timeline}=await import(P+'/danger.ts')
const {cue,normal,blind}=JSON.parse(readFileSync(new URL('baseline.json',import.meta.url)))
const {runner,loss}=normal.entry
const tape=record(reference(2201),540)
const incident=timeline(tape.events,540).losses.find(l=>l.gain.time===loss)
const j=tape.frames[cue].players.findIndex(p=>p.id===runner)
const view=read(tape,j,cue).beliefs[cue]
assert.equal(digest(view),normal.firstView)
const results=['hold','stand','miss'].map(arm=>branch(tape,incident,j,view,arm))
assert.deepEqual(results[0].alternative.entry,blind.entry)
assert.deepEqual(results[0].actual.entry,normal.entry)
console.log(JSON.stringify(results,null,2))
