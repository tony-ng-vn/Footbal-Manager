import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {reference,record,read,contrast,movement,digest}=await import(process.env.K+'/game.ts')
const {cue,normal}=JSON.parse(readFileSync(new URL('baseline.json',import.meta.url)))
const {runner,winner}=normal.entry
const hide=process.argv[2]==='ball'?'ball':winner
const tape=record(reference(2201),cue+2)
const j=tape.frames[cue].players.findIndex(p=>p.id===runner)
const original=read(tape,j,cue+2)
assert.equal(digest(original.beliefs[cue]),normal.firstView)
const {masked,...test}=contrast(tape,j,original,cue,hide,cue+2)
const at=t=>({tick:t,original:original.intents[t],masked:masked.intents[t],changeFromPrior:movement(original.intents[t],original.intents[cue-1])})
console.log(JSON.stringify({hide,...test,request:[at(cue),at(cue+1),at(cue+2)]},null,2))
assert(test.isolated)
assert(test.changes.some(r=>r.changed),'No decision change after one omission')
