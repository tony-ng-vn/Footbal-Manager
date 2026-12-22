// Run at the repository root with Node 24. The Node checks use the exact
// framing of the lead's match-check.mjs, including the final decision.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { readFileSync as read, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { match } from '../../../src/eleven/match.ts'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { substeps } from '../../../src/small-match/engine.ts'
import { impulse, instant } from '../integration/passage.ts'
import { cases, fixtureAt } from './fixtures.ts'
import { session } from './record.ts'
export const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const identity = e => e && [e.kind, e.team, e.player ?? null, e.action ?? null, e.restart ?? null]
const encode = s => JSON.stringify([s.period,s.halfEnd,s.frame,s.frameHits]) + '\n'

export function collector() {
  const frames = createHash('sha256'), stream = createHash('sha256')
  const events = [], changes = [], paths = [], ticks = []
  function observe(s) {
    const f = s.frame
    assert.equal(f.tick, ticks.length)
    const line = encode(s)
    frames.update(line)
    stream.update(JSON.stringify(s) + '\n')
    ticks.push(createHash('sha256').update(line).digest('hex'))
    events.push(...s.events)
    changes.push(...s.changes)
    if (!f.restart && f.tick % hz === 0) paths.push([f.tick / hz, f.ball.x, f.ball.y, ...f.players.flatMap(p => [p.x, p.y])])
  }
  function finish() {
    return { samples:ticks.length, frameHash:frames.digest('hex'), streamHash:stream.digest('hex'),
      eventHash:hash(events), coachHash:hash(changes), pathHash:hash(paths), events, changes, paths, ticks }
  }
  return { observe, finish }
}

export function raw(index) {
  const c = collector()
  for (const s of match(fixtureAt(index), { seconds:cases[index].seconds })) c.observe(s)
  return c.finish()
}

function shared(directory, row, actual) {
  const folder = join(directory, String(row.seed))
  const json = name => JSON.parse(read(join(folder,name)))
  const info = json('manifest.json')
  assert.equal(info.manifest,'598770378ebaa22fd39c215e9191facd3ae9bc2c350139e7dcc72687f99f6c18')
  assert.equal(info.variant,'joint')
  assert.equal(info.seed,row.seed)
  const summary = json('summary.json')
  const unpack = key => JSON.parse(gunzipSync(read(join(folder,key+'.json.gz'))))
  const history = unpack('events')
  assert.equal(hash(history),summary.eventHash)
  const events = history.filter(e=>e.time <= row.seconds)
  const paths = unpack('paths').filter(p=>p[0] <= row.seconds)
  const changes = json('changes.json').filter(c=>c.tick <= row.seconds*hz)
  assert.deepEqual(events, JSON.parse(JSON.stringify(actual.events)))
  assert.equal(hash(paths),actual.pathHash)
  assert.equal(hash(changes),actual.coachHash)
  return { sourceManifest:info.manifest, fullEventHash:summary.eventHash, prefixEventHash:hash(events),
    events:events.length, liveSeconds:paths.length, positionsPerSecond:23, changes:changes.length }
}

export function details(index, directory) {
  const expected = raw(index), audit = collector()
  const { config, replay, plays, misses } = session(index,audit.observe)
  const actual = audit.finish()
  assert.equal(actual.frameHash, expected.frameHash)
  assert.equal(actual.streamHash, expected.streamHash)
  assert.equal(actual.eventHash, expected.eventHash)
  assert.equal(hash(replay.events),actual.eventHash)
  const { ticks, paths, ...digest } = actual
  const row = cases[index]
  const full = directory && row.variation === 'reference' ? shared(directory,row,actual) : undefined
  const event = e => e ? replay.events.indexOf(e) : null
  const player = id => replay.roster.findIndex(p=>p.id===id)
  const readings = {}
  for (const f of replay.frames) for (const [i,b] of f.beliefs.entries()) {
    const key = b.announced ? 'announced' : !b.ball ? 'missing' : b.ball.age ? 'stale' : 'fresh'
    readings[key] ??= { count:0, first:[f.tick,b.self.id] }
    readings[key].count++
    if (b.ball && b.ball.age === 0 && !b.announced)
      assert.ok(Math.hypot(b.ball.x-f.ball.x,b.ball.y-f.ball.y) < 1e-10)
    if (b.ball?.age) {
      const from = replay.frames[f.tick - Math.round(b.ball.age*hz)].beliefs[i]
      assert.equal(from.ball?.age,0)
      if (!from.announced && Math.hypot(b.ball.x-from.ball.x,b.ball.y-from.ball.y)>.01) {
        readings[key].forecastDiffers = (readings[key].forecastDiffers ?? 0)+1
        readings[key].example ??= [f.tick,b.self.id,b.ball.age,from.ball,b.ball]
      }
    }
  }
  return { ticks, summary:{ input:{...row,fixture:config,hz,substeps,firstTick:0,lastTick:replay.end},...digest,
    replayHash:hash(replay), unobservedStreamHash:expected.streamHash, full, readings,
    contacts:replay.events.flatMap((e,i)=>impulse(e)?[{event:i,...instant(e)}]:[]),
    receptions:plays.map(p=>({ receiver:p.player, delivery:event(p.pass), contact:event(p.contact),
      nearestAtDecision:p.defender, gapM:p.gap, priorGapM:p.was, closingWithin3m:p.pressure, support:p.support,
      request:replay.requests[p.contact.decisionTick][player(p.player)], strike:event(p.strike), nextPlayerContact:event(p.other),
      firstControl:event(p.control), lostTo:event(p.loss?.take), lossConfirmed:event(p.loss?.control) })),
    noImpulse:misses.map(m=>({ ...m, commands:replay.requests.slice(m.start,m.end+1).map(r=>{
      const {action,chosenAt,swing} = r[player(m.player)]
      return {action,chosenAt,swing}
    }), later:event(replay.events.find(e=>impulse(e)&&e.player===m.player&&e.decisionTick>m.end)) })),
  } }
}

if (import.meta.main) {
  const [, , out, ...indices] = process.argv
  const rows = indices.map(i=>details(+i,process.env.FULL_JOINT))
  writeFileSync(out,JSON.stringify(rows)+'\n',{flag:'wx'})
  for(const {summary:s} of rows) console.log(JSON.stringify({seed:s.input.seed,samples:s.samples,events:s.events.length,
    frame:s.frameHash, event:s.eventHash,full:s.full, sight:s.readings,plays:s.receptions.map(p=>[p.receiver,p.contact,p.strike,p.lossConfirmed]),
    empty:s.noImpulse.map(p=>[p.player,p.start,p.end,p.later])}))
}
