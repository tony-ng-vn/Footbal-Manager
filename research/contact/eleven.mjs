// This run requires the parameterized engine. See eleven.md for the pinned revision.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import * as engine from '../../src/small-match/engine.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { bootHeight } from '../../src/small-match/ankle.ts'
import { DT } from '../../src/physics/types.ts'
import { distance, observe } from './observe.ts'
import { goalTrial } from './goal.mjs'

const cases = {
  crossing:{}, late:{crossAt:.6}, early:{crossAt:.4}, angle:{facing:15},
  turn:{turn:6}, opposite:{turn:-6}, aligned:{approach:6},
  deflection:{facing:-15,seconds:20}, wide:{approach:28,seconds:6},
}
const exact = data => JSON.stringify(data)
const degrees = (v,end) => Math.atan2(end*v.y,end*v.x)*180/Math.PI

function run(settings) {
  const { options, from, guard, passer, end } = goalTrial(settings)
  const index = from.players.findIndex(p=>p.id===guard)
  const samples = []
  const replay = engine.simulate(options, {
    from, inspect(step,ball,feet) {
      samples.push({ time:step*DT, velocity:ball.velocity, height:ball.position.z,
        gap:distance(ball.position,feet[index])-contactDistance })
    },
  })
  const { impacts, replay:instrumented } = observe(goalTrial(settings))
  assert.equal(exact(instrumented)===exact(replay),true,'The instrument changed the run')
  const events = replay.events.filter(e=>e.kind!=='control')
  const kick = impacts.find(e=>e.player===passer && e.kind==='strike')
  const block = impacts.find(e=>e.player===guard && e.kind==='touch')
  const exit = events.find(e=>e.kind==='out' || e.kind==='goal')
  const restart = events.find(e=>e.kind==='restart')
  const resumed = restart && impacts.find(e=>e.time>=restart.time)
  const outgoing = kick && samples.find(s=>s.time>kick.time)
  const approach = kick ? samples.filter(s=>s.time>kick.time && s.time<(exit?.time ?? Infinity) && s.height<=bootHeight) : []
  return { events, kick, block, exit, restart, resumed, frameHits:replay.frameHits,
    departure:outgoing && degrees(outgoing.velocity,end),
    nearestSample:!block && approach.length ? Math.min(...approach.map(s=>s.gap)) : undefined,
    path:replay.frames.map(f=>f.ball) }
}

function signature(r) {
  return { events:r.events, frameHits:r.frameHits, ball:r.path }
}

async function check() {
  const rows = {}, results = {}
  for (const [name,settings] of Object.entries(cases)) {
    const pair = run(settings)
    const full = { ...settings, count:22 }
    const r = run(full)
    // Award and placement must agree. The nearest available restart taker
    // (and the options they see) can change when more players are present.
    const head = s => {
      const cut = s.events.findIndex(e=>e.kind==='restart')
      if (cut < 0) return s.events
      const { player, ...award } = s.events[cut]
      return [...s.events.slice(0,cut),award]
    }
    assert.deepEqual(head(r),head(pair))
    assert.deepEqual(signature(run({...full,reverse:true})),signature(r))
    assert.deepEqual(signature(run({...full,keeper:false})),signature(r))
    const { path, ...details } = r
    results[name] = { settings:full, ...details }
    rows[name] = { direction:r.departure?.toFixed(2), block:r.block?.time.toFixed(4),
      missMm:r.nearestSample===undefined ? undefined : Math.round(1000*r.nearestSample),
      line:r.exit?.kind, next:r.restart?.restart, resumed:r.resumed?.time.toFixed(4) }
    for (const ends of [{end:-1},{attack:1},{end:-1,attack:1}]) {
      const other = run({ ...full, ...ends })
      const a = head(r), b = head(other)
      assert.equal(a.length,b.length)
      for (let i=0;i<a.length;i++) {
        const u = a[i], v = b[i], sign = ends.end ?? 1
        assert.equal(u.kind,v.kind)
        assert.equal(u.restart,v.restart)
        assert.equal(u.team,ends.attack ? 1-v.team : v.team)
        assert(Math.abs(u.time-v.time)<1e-6)
        assert(Math.hypot(u.position.x-sign*v.position.x,u.position.y-sign*v.position.y)<1e-5)
      }
    }
  }
  console.table(rows)
  await mkdir('artifacts/contact',{recursive:true})
  await writeFile('artifacts/contact/goals.json',JSON.stringify(results,null,2)+'\n')
}

if ('stream' in engine) await check()
else console.log('Full-pitch checks skipped. Use the parameterized engine described in research/contact/eleven.md.')
