import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TICK_HZ } from '../../../../src/types.ts'
import { play } from '../../core/arena.ts'
import { seeds } from '../../core/seeds.ts'
import { departure, departureFrames } from './departure.ts'
import type { MatchEvent, MatchFrame } from '../../../../src/small-match/model.ts'

test('sparse departure samples preserve strike decisions and both following frames', async () => {
  const [seed] = seeds('07-finishing-vs-keeper', 'demo', 1)
  for (const env of ['3v3', '11v11'] as const) {
    const team = { label: 'base' }
    const tape = departureFrames()
    const game = await play(env, team, team, seed, { seconds: 20, halfSeconds: 10, frames: true, onSample: tape.observe })
    const full = game.frames!
    assert.equal(tape.count, full.length)
    assert.deepEqual(tape.hits, game.frameHits ?? [])
    assert.ok(tape.frames.filter(Boolean).length < full.length)
    const strikes = game.events!.filter(e => e.kind === 'strike' && (e.action === 'pass' || e.action === 'shoot'))
    assert.ok(strikes.length)
    for (const e of strikes) {
      const tick = Math.floor(e.time * TICK_HZ + 1e-9)
      const sparse = departure(tape.frames, game.events!, tape.hits, e)
      assert.deepEqual(sparse, departure(full, game.events!, game.frameHits ?? [], e))
      if (full[e.decisionTick!].restart) assert.equal(sparse.aim, undefined)
      for (let i = tick; i <= tick + 2; i++) assert.deepEqual(tape.frames[i], full[i])
    }
  }
})

test('a strike on a boundary keeps the preceding decision and both post-impact samples', () => {
  const tape = departureFrames()
  const frames = [0,1,2,3,4].map(tick => ({ tick, ball: { x:tick, y:0, z:0 }, score:[0,0] as [number,number], players:[], intents:[], boots:[] }))
  const e = { team:0 as const, kind:'strike' as const, action:'pass' as const, position:{x:0,y:0}, time:2/TICK_HZ, decisionTick:1 }
  for (const f of frames) tape.observe(f, f.tick === 2 ? [e] : [])
  assert.equal(tape.frames[1],frames[1])
  assert.equal(tape.frames[3],frames[3])
  assert.equal(tape.frames[4],frames[4])
})

function example() {
  const aim = {x:4,y:0}, point = {x:0,y:0}
  const player = { id:'A',team:0 as const,keeper:false,number:7,facing:0,vx:0,vy:0,...point }
  const event: MatchEvent = { team:0,player:'A',action:'pass',kind:'strike',time:.1,decisionTick:1,position:point }
  const frames: MatchFrame[] = [0,1,2,3,4].map(tick => ({
    tick,score:[0,0],players:[player],boots:[],
    ball: { x:tick, y:tick===2 ? 2 : 0, z:0 },
    intents: [{action:tick===1?'pass':'hold',swing:tick===1?7:0,aim:tick===1?aim:undefined,target:point,facing:0,reason:'test'}],
  }))
  return {frames,event,aim}
}

test('open-play aim uses the driving request and samples strictly after impact', () => {
  const {frames,event,aim} = example()
  for (const time of [.075,.1]) {
    const e = {...event,time}
    const tape = departureFrames()
    for (const f of frames) tape.observe(f, f.tick === 2 ? [e] : [], [])
    const dense = departure(frames,[e],[],e)
    assert.deepEqual(departure(tape.frames,[e],tape.hits,e),dense)
    assert.equal(dense.aim,aim)
    assert.equal(dense.line?.from,frames[time===.1 ? 3 : 2].ball)
    assert.equal(dense.line?.direction === 0,time===.1)
  }
  const kick = {kind:'kickoff' as const,spot:event.position,taker:'A',team:event.team}
  frames[1].restart = kick
  assert.equal(departure(frames,[event],[],event).excluded,'restart')
  frames[1].restart = undefined
  frames[3].restart = kick
  assert.equal(departure(frames,[event],[],event).excluded,'stoppage')
})

test('a delayed strike uses just its active request, even between two other aims', () => {
  const {frames,event,aim} = example()
  const request = frames[1].intents[0]
  frames[0].intents[0] = {...request,aim:{x:0,y:5}}
  frames[2].intents[0] = {...request,aim:{x:0,y:-5}}
  assert.equal(departure(frames,[event],[],event).aim,aim)
  request.action = 'hold'
  assert.equal(departure(frames,[event],[],event).excluded,'unmatched request')
  const stale = {...event,decisionTick:0}
  assert.equal(departure(frames,[stale],[],stale).excluded,'unknown decision')
  request.action = 'shoot'
  const shot = {...event,action:'shoot' as const}
  frames[1].restart = {kind:'kickoff',spot:event.position,taker:'A',team:event.team}
  const restart = departure(frames,[shot],[],shot)
  assert.equal(restart.excluded,'restart')
  assert.equal(restart.aim,undefined)
  assert.ok(restart.line)
})

test('unknown or withdrawn requests and interrupted departures have explicit exclusions', () => {
  const {frames,event} = example()
  for (const change of [{kind:'touch' as const},{decisionTick:undefined},{decisionTick:-1},{decisionTick:0},{decisionTick:2},
    {team:1 as const},{player:'absent'},{handling:'throw' as const}]) {
    const e = {...event,...change}
    assert.equal(departure(frames,[e],[],e).aim,undefined)
  }
  const intent = frames[1].intents[0]
  const aim = intent.aim
  intent.aim = undefined
  assert.equal(departure(frames,[event],[],event).excluded,'unknown aim')
  intent.aim = aim
  intent.swing = 0
  assert.equal(departure(frames,[event],[],event).excluded,'residual')
  intent.swing = 7
  assert.equal(departure(frames,[event],undefined,event).excluded,'unknown frame hits')
  const tape = departureFrames()
  for (const f of frames) tape.observe(f, f.tick===2?[event]:[], f.tick===4?[{part:'post',position:f.ball,time:.2}]:[])
  assert.equal(departure(tape.frames,[event],tape.hits,event).excluded,'frame hit')
  for (const kind of ['offside','second-touch','goal','out','restart','touch','strike'] as const) {
    const other = {...event,kind,player:'B'}
    assert.equal(departure(frames,[other,event],[],event).aim,undefined)
    assert.equal(departure(frames,[event,{...other,time:.17}],[],event).aim,undefined)
    assert.ok(departure(frames,[event,{...other,time:.21}],[],event).aim)
  }
  const shot = {...event,action:'shoot' as const}
  intent.action = 'shoot'
  const clean = departure(frames,[shot],[],shot)
  assert.equal(clean.aim,intent.aim)
  const noCoverage = departure(frames,[shot],undefined,shot)
  assert.equal(noCoverage.aim,undefined)
  assert.deepEqual(noCoverage.line,clean.line)
  const legacy = departureFrames()
  for (const f of frames) legacy.observe(f, f.tick===2?[shot]:[])
  assert.equal(legacy.hits,undefined)
  assert.equal(departure(frames.slice(0,4),[shot],[],shot).excluded,'missing samples')
  frames[4].ball.x = frames[3].ball.x+.01
  assert.equal(departure(frames,[shot],[],shot).excluded,'short displacement')
})
