// Compare two scorers on the same archived samples. Do not run a simulation.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'

const [oldDir, newDir, evidence] = process.argv.slice(2)
const load = dir => import(pathToFileURL(resolve(dir, 'research/phase1/receive/study.ts')))
const before = await load(oldDir), after = await load(newDir)
const source = file => JSON.parse(gunzipSync(readFileSync(resolve(evidence,file + '.json.gz'))))
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const rows = []

function check(file, arm, trace) {
  // The archive records the actual receiving player, marker, requests,
  // ball and events. Those are the only replay columns needed here.
  const frames = trace.states.map(s => ({tick:s.view.tick,players:[s.body,s.actualMarker],ball:s.ball,intents:[s.intent]}))
  const replay = {seed:trace.scene.seed, frames, events:trace.events}
  const samples = []
  for (const s of trace.trajectory) {
    const v=s.velocity
    samples[s.step]={players:[s.body,s.opponent],ball:s.ball,speed:Math.hypot(v.x,v.y,v.z)}
  }
  const id=frames[0].players[0].id
  const args=[replay,trace.scene.team,samples]
  const a=before.outcome(...args,id), b=after.outcome(...args,id)
  assert.deepStrictEqual(a,b)
  assert(Number.isFinite(b.travel))
  const saved=Object.fromEntries(Object.keys(a).map(k=>[k,trace.result[k]]))
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(saved)))
  const missing=before.outcome(...args)
  const noFocus=after.outcome(...args)
  assert.deepStrictEqual(noFocus,missing)
  assert.equal(noFocus.travel,undefined)
  assert.deepStrictEqual(after.outcome(...args,undefined),noFocus)
  const oldEmpty=before.outcome(...args,''), newEmpty=after.outcome(...args,'')
  assert.equal(oldEmpty.travel,'')
  assert.deepStrictEqual({...oldEmpty,travel:undefined},missing)
  assert.deepStrictEqual(newEmpty,noFocus)
  const other=frames[0].players[1].id
  assert.deepStrictEqual(before.outcome(...args,other),after.outcome(...args,other))
  const failure = module => {
    try { module.outcome(...args,'missing-player') }
    catch (e) { return {name:e.name,message:e.message} }
    assert.fail('A nonempty unknown id must not become equivalent to no focus.')
  }
  const oldFailure=failure(before)
  assert.deepStrictEqual(failure(after),oldFailure)
  const group = (module,values) => module.summary(values.map(result=>({
    seed:replay.seed,team:trace.scene.team,panel:'existing',base:result,test:result})))
  assert.deepStrictEqual(group(before,[a,missing,oldEmpty]),group(after,[b,noFocus,newEmpty]))
  rows.push({file,arm,seed:replay.seed,focus:id,outcome:b.outcome,chain:b.chain,travel:b.travel,
    first:b.first?.time,second:b.second?.time,rival:b.rival?.time,
    savedAgrees:true,focusedSha256:digest(b),absentSha256:digest(noFocus),emptySha256:digest(newEmpty),
    oldEmptyTravel:oldEmpty.travel,correctedEmptyTravel:typeof newEmpty.travel,unknownId:oldFailure})
}
for (const file of ['trace-main','trace-positive','trace-masked']) check(file,'unchanged',source(file))
for (const file of ['r4-close-9862012-0--1-start.trace','r4-close-9862009-0--1-start.trace']) {
  const pair=source(file)
  for(const arm of ['base','test']) check(file,arm,pair[arm])
}
assert.equal(rows.length,7)
assert(rows.some(x=>x.chain) && rows.some(x=>!x.chain))
assert(rows[3].chain && !rows[4].chain)
assert(!rows[5].chain && rows[6].chain)
console.log(JSON.stringify({observations:rows.length,focusedUnchanged:true,omittedUnchanged:true,
  emptyMatchesOmitted:true,otherPlayerUnchanged:true,unknownPlayerFailurePreserved:true,
  mixedSummaryUnchanged:true,rows},null,2))
