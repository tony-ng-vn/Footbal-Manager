// From the repository root. Uses the independent Node 24 references read-only.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const local = path => import(pathToFileURL(resolve(path)))
const { reference } = await local('src/eleven/match.ts')
const { opening } = await local('research/phase1/integration/recording.ts')
const { timeline } = await local('src/match-view/timeline.ts')
const { inspect, passages, impulse, instant, distance } = await local('research/phase1/integration/passage.ts')
const { capture, compare } = await local('research/phase1/integration/compare.ts')
const { TICK_HZ: hz } = await local('src/types.ts')
const { substeps } = await local('src/small-match/engine.ts')
assert.equal(hz, 20)
assert.equal(substeps * hz, 120)
const refs = JSON.parse(readFileSync(new URL('../../receipts/sequence-reference.json', import.meta.url)))
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const summary = { node:process.version, hz, substeps, cases: [], contacts:0, seekChecks:0, maxTimeErrorS:0, maxHorizontalErrorM:0 }
const rounded = n => Math.round(n * 1000) / 1000
const event = e => e && ({ player:e.player, time:e.time, kind:e.kind, request:e.action, decision:e.decisionTick,
  pointM:[rounded(e.position.x), rounded(e.position.y)], ...(impulse(e) ? instant(e) : {}) })
for (const [seed, players] of [[83167,['away-6','home-8']], [2201,['away-6','away-9']], [2202,['home-10']]]) {
  const ref = refs.find(r => r.seed === seed)
  const replay = opening(reference(seed))
  const hash = digest(replay.events.filter(e => e.time <= 15))
  assert.equal(hash, ref.shortHash)
  const before = digest([replay.requests,replay.frames.map(f => f.ball),replay.events])
  const reel = timeline(replay)
  const hits = replay.events.filter(impulse)
  summary.contacts += hits.length
  for (const hit of [...hits,...hits.toReversed()]) {
    const { step, fraction } = instant(hit)
    const rebuilt = hit.decisionTick / hz + (step + fraction) / (hz * substeps)
    const err = distance(reel.pose(hit.time * hz).ball, hit.position)
    summary.maxHorizontalErrorM = Math.max(err, summary.maxHorizontalErrorM)
    summary.maxTimeErrorS = Math.max(Math.abs(hit.time - rebuilt), summary.maxTimeErrorS)
    summary.seekChecks++
  }
  const data = { seed, hash, frames:replay.frames.length, contacts:hits.length, passages:[] }
  for (const player of players) {
    const anchor = ref.rows.find(r => r.by === player && r.label === (player === 'away-9' ? 'middle' : 'closing'))
    const p = passages(replay).find(p => p.player === player && rounded(p.contact.time) === anchor.contact)
    assert.ok(p)
    const tick = p.contact.decisionTick
    const after = replay.frames[anchor.tick]
    const gap = distance(...[player, anchor.opp].map(id => after.players.find(p => p.id === id)))
    assert.equal(rounded(gap), anchor.d)
    const next = p.strike ?? p.other
    assert.equal(next?.player, anchor.next)
    if (next) {
      assert.equal(rounded(next.time - p.contact.time), anchor.delay)
      assert.ok(next.time * hz <= p.endTick)
    }
    const trace = capture(replay, player, tick)
    assert.deepEqual(compare(JSON.stringify(trace),trace).changed,[])
    const { request, next:change } = inspect(replay, player, tick)
    data.passages.push({ player, request:request.action, nextRequest:change, touch:event(p.contact),
      decisionGapM:rounded(p.gap), resultTick:anchor.tick, resultGapM:rounded(gap), independentClass:anchor.label,
      other:event(p.other), strike:event(p.strike), control:event(p.control), loss:!!p.loss,
      endTick:p.endTick, endBallM:[replay.frames[p.endTick].ball.x,replay.frames[p.endTick].ball.y].map(rounded) })
  }
  if (seed === 83167) {
    const miss = inspect(replay,'away-8',221)
    assert.ok(miss.request.swing > 0 && !miss.contacts.length)
    data.noContact = { id:'away-8', tick:221, swingMps:miss.request.swing, contacts:miss.contacts.length }
    const trace = capture(replay, 'away-6', 121)
    const altered = structuredClone(trace)
    altered.rows[122].ball[0] += .01
    assert.deepEqual(compare(JSON.stringify(altered),trace).changed, [122])
    data.syntheticSensitivity = 'A 1 cm change to the saved ball x only flagged row 122.'
  }
  assert.equal(digest([replay.requests,replay.frames.map(f => f.ball),replay.events]), before)
  data.afterSeekUnchanged = true
  summary.cases.push(data)
}
assert.ok(summary.maxHorizontalErrorM < 1e-8 && summary.maxTimeErrorS < 1e-10)
console.log(JSON.stringify(summary,null,2))
