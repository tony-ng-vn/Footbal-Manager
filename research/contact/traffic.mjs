// Can a request to avoid body contact also steer the runner off the ball?
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFile,mkdir,writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { TICK_HZ } from '../../src/types.ts'
import { simulate } from '../../src/small-match/engine.ts'
import { play } from '../../src/small-match/index.ts'
import { makeSensor } from '../../src/small-match/perception/sight.ts'
import { makeBrain } from '../../src/small-match/player.ts'
import { support } from '../../src/small-match/team.ts'
import { motor } from '../../src/small-match/movement.ts'
import { checkpoints } from '../small-match/release/trials.ts'
import { audit } from '../small-match/evaluation/audit.ts'
import { avoid,unopposed } from './avoid.mjs'

const digest = replay=>hash('sha256',JSON.stringify(replay))
const group = rows=>Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r.action)).map(([k,v])=>[k,v.length]))
const horizon = TICK_HZ/2

// Only for recordings with uninterrupted, facing-based observation from
// kickoff. No ball velocity or opponent velocity enters the sensor.
function proposals(replay) {
  const sensors = new Map(), rows = []
  for (const f of replay.frames.slice(0,-1)) for (const [i,p] of f.players.entries()) {
    if (!sensors.has(p.id)) {
      const team = replay.config?.teams[p.team]
      const profile = team && team.roster.find(q=>q.number===p.number)
      if (team) assert(Number.isFinite(profile?.peripheral))
      sensors.set(p.id,makeSensor(undefined,profile?.peripheral))
    }
    const view = sensors.get(p.id)({ tick:f.tick,self:p,others:f.players.filter(o=>o!==p),
      ball:{ ...f.ball,vx:0,vy:0 },restart:f.restart })
    const q = f.intents[i], candidate = avoid(view,q,'margin')
    if (candidate!==q) rows.push({ tick:f.tick,id:p.id,action:q.action,swing:q.swing,
      original:q.target,candidate:candidate.target,ball:view.ball })
  }
  return rows
}

function measured(stats) {
  const legs = new Map(), move = motor(legs)
  return (players,requests,...pitch)=>{
    const free = players.map((p,i)=>unopposed(p,legs,requests[i],...pitch))
    const boots = move(players,requests,...pitch)
    let adjusted = false
    for (const [i,p] of players.entries()) {
      const dv = Math.hypot(p.vx-free[i].vx,p.vy-free[i].vy)
      if (dv<=1e-8) continue
      adjusted = true
      stats.max = Math.max(stats.max,dv)
    }
    if (adjusted) stats.steps++
    return boots
  }
}

function run(seed,mode,{ branch,point,ticks=horizon,stats }={}) {
  const saved = branch && structuredClone(branch)
  let i = 0
  const brain = ()=>{
    let view
    const decide = makeBrain(support,{ observe:b=>{view=b} })(saved?.minds[i++])
    return sight=>{
      const plan = decide(sight)
      if (point && (view.tick!==point.tick || view.self.id!==point.id)) return plan
      const adjusted = avoid(view,plan,mode)
      if (point) {
        assert.deepEqual(plan.target,point.original)
        if (mode==='margin') assert.deepEqual(adjusted.target,point.candidate)
      }
      return adjusted
    }
  }
  return simulate({ seed,seconds:point && (point.tick+ticks)/TICK_HZ,
    brains:[brain,brain],motor:()=>stats?measured(stats):motor(saved?.legs) },{ from:saved?.state })
}

function first(events,id) {
  const first = events.find(e=>['touch','strike','goal','out'].includes(e.kind))
  if (!first || first.kind==='goal' || first.kind==='out') return {}
  // Keep the recorded order, including a second participant at the same time.
  const hits = events.filter(e=>e.time===first.time && (e.kind==='strike' || e.kind==='touch'))
  return { kind:hits.find(e=>e.player===id)?.kind,time:first.time,
    contacts:hits.map(({player,kind})=>({ player,kind })) }
}

function compare(replay,rows) {
  const last = new Map()
  const starts = rows.filter(({id,tick})=>{
    const previous = last.get(id)
    last.set(id,tick)
    return tick+horizon<replay.frames.length && previous!==tick-1
  })
  const states = checkpoints(replay.seed,new Set(starts.map(r=>r.tick)))
  return starts.map(r=>{
    const branch = states.get(r.tick)
    const a = run(replay.seed,'original',{ branch,point:r })
    const b = run(replay.seed,'margin',{ branch,point:r })
    const from = branch.state.eventCount
    assert.deepEqual(a.frames,replay.frames.slice(r.tick,r.tick+horizon+1))
    assert.deepEqual(a.events,replay.events.slice(from,from+a.events.length))
    const original = first(a.events,r.id), margin = first(b.events,r.id)
    // A half-second change may only be a delay. Keep the paired endpoint
    // above and inspect the next second separately for changed cases.
    let later
    if (original.kind!==margin.kind) {
      const ticks = Math.min(horizon+TICK_HZ,replay.frames.length-r.tick-1)
      const extended = run(replay.seed,'margin',{ branch,point:r,ticks })
      assert.deepEqual(extended.frames.slice(0,horizon+1),b.frames)
      const end = replay.frames[r.tick+ticks].tick/TICK_HZ
      const events = replay.events.slice(from).filter(e=>e.time<end)
      later = { end,original:first(events,r.id),margin:first(extended.events.filter(e=>e.time<end),r.id) }
    }
    return { tick:r.tick,id:r.id,action:r.action,original,margin,later }
  })
}

await mkdir('artifacts/contact',{recursive:true})
for (const arg of process.argv.slice(2)) {
  if (arg.endsWith('.gz')) {
    const input = await readFile(arg)
    // This file predates independent gaze. A later recording would require
    // the actual private sight lines and a continuous history for every actor.
    assert.equal(hash('sha256',input),'c4061814549baaaba8b4653e084c26f749883ac63b53e3065e8e8ecbd412f87a')
    const replay = JSON.parse(gunzipSync(input))
    const rows = proposals(replay)
    console.log('archive only',rows.length,group(rows),group(rows.filter(r=>r.swing)))
    await writeFile('artifacts/contact/traffic-archive.json',JSON.stringify(rows)+'\n')
    continue
  }
  const seed = Number(arg)
  assert(Number.isSafeInteger(seed))
  const replay = play(seed), rows = proposals(replay)
  const pairs = compare(replay,rows)
  const gains = pairs.filter(p=>!p.original.kind && p.margin.kind)
  const losses = pairs.filter(p=>p.original.kind && !p.margin.kind)
  console.log(seed,rows.length,group(rows),'starts',pairs.length,'gains',gains.length,'losses',losses.length)
  const live = []
  for (const mode of ['original','margin']) {
    const constraints = { steps:0,max:0 }
    const game = run(seed,mode,{ stats:constraints })
    const sha256 = digest(game)
    assert.equal(digest(mode==='original'?replay:run(seed,mode)),sha256)
    const { errors,warnings,peakContacts,longestRestart } = audit(game)
    const strikes = group(game.events.filter(e=>e.kind==='strike'))
    const touches = game.events.filter(e=>e.kind==='touch').length
    const otherStrikes = game.events.filter(e=>e.kind==='strike' && !['pass','carry','shoot'].includes(e.action))
    live.push({ mode,sha256,errors,warnings,peakContacts,longestRestart,strikes,touches,otherStrikes,constraints })
    console.log(mode,sha256,strikes,touches,errors,warnings.length,constraints)
    if (errors.length) process.exitCode = 1
  }
  await writeFile('artifacts/contact/traffic-'+seed+'.json',JSON.stringify({rows,pairs,live})+'\n')
}
