// Freeze in load.md. Test a passive collision when one runner is faster.
import assert from 'node:assert/strict'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { DT } from '../../src/physics/types.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { pressure,withRunners,drill } from './drills.ts'
import { comparison } from './comparison.mjs'

const mode = process.argv[2]
assert(['original','recoil'].includes(mode))
const { run,make } = await comparison(mode)
const { loads } = await import('./load.mjs')
const { simulate } = await import('../../src/small-match/engine.ts')
const { bootHeight,give } = await import('../../src/small-match/ankle.ts')
const pitch = process.argv.includes('--regulation') ? (await import('../../src/eleven/formation.ts')).regulation : null
const distance = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const file = name=>'artifacts/contact/squeeze-'+name+(pitch ? '-full' : '')+'.json'
const results = []
let restored = 0

function measure(scenario,count,reverse) {
  const { moving,speed,offset,brake } = scenario
  const start = pressure(true,brake ? .45 : Infinity,moving,speed,offset)
  const { options,from } = drill(withRunners(start,count),2)
  if (reverse) {
    from.players.reverse()
    from.boots.reverse()
  }
  if (pitch) options.period = { players:structuredClone(from.players),pitch,homeDirection:1,
    score:[0,0],startTick:0,circle:pitch.circle,offside:true,opening:0 }
  const observation = run({ options:{ ...options,motor:()=>make(new Map()) },from:structuredClone(from) },
    { boundaries:true })
  const { replay,hits,rows } = observation
  const legs = new Map()
  let checkpoint
  const reference = simulate({ ...options,motor:()=>make(legs) },{ from,before(state) {
    if (!checkpoint && [...state.ankles.values()].some(v=>v.motion))
      checkpoint = structuredClone({ state,legs })
  } })
  assert.deepEqual(replay,reference)
  if (checkpoint) {
    const { state,legs } = checkpoint
    const again = simulate({ ...options,motor:()=>make(legs) },{ from:state })
    assert.deepEqual(again.events,replay.events.slice(state.eventCount))
    assert.deepEqual(again.frames,replay.frames.slice(state.tick))
    restored++
  }
  assert(hits.every(h=>h.kind==='touch'))
  const records = loads(observation)
  const active = start.players.map(p=>from.players.findIndex(a=>p.id===a.id))
  let gap = Infinity, fold = 0, peak = 0, beyond = 0
  const path = []
  for (const r of rows) {
    if (!r.ball) continue
    path.push([r.ball,...active.map(i=>[r.players[i],r.start[i],r.end[i],r.boots[i]])])
    let closest = Infinity
    for (const i of active) {
      if (r.ball.position.z<=bootHeight) closest = Math.min(closest,distance(r.ball.position,r.boots[i])-contactDistance)
      fold = Math.max(fold,distance(r.raw[i],r.boots[i]))
      peak = Math.max(peak,distance(r.start[i],r.end[i])/DT)
    }
    gap = Math.min(gap,closest)
    if (closest < -give-1e-9) beyond++
  }
  const magnitude = records.reduce((sum,r)=>sum+r.magnitude,0)
  const jumps = records.filter(r=>r.status==='loaded' && r.previous.next).map(r=>r.previous.next.change)
  const data = { ...scenario,count:records.length,magnitude,gap,beyond,fold,peak,
    jump:jumps.length ? Math.max(...jumps) : null,first:records[0] ?? null }
  const frames = replay.frames.map(f=>[f.ball,...active.map(i=>[f.players[i],f.boots[i]])])
  return { data,path,frames,events:replay.events,hits:hits.map(({index,...hit})=>hit) }
}

// A different summation order can affect a component of the unrounded
// coupled impulse. Check the entire visible and physical path exactly.
// Retain the largest raw delta. A single contact has no such allowance.
function compare(a,b,reverse) {
  assert.deepEqual(b.events,a.events)
  assert.deepEqual(b.frames,a.frames)
  assert.deepEqual(b.path,a.path)
  assert.equal(b.hits.length,a.hits.length)
  let delta = 0
  for (const [i,h] of b.hits.entries()) {
    const expected = a.hits[i]
    if (reverse && h.simultaneous>1) {
      for (const k of ['x','y','z'])
        delta = Math.max(delta,Math.abs(h.impulse[k]-expected.impulse[k]))
      assert(delta<=1e-12,'Coupled impulse differs by '+delta+' N s')
      assert.deepEqual({ ...h,impulse:expected.impulse },expected)
    } else assert.deepEqual(h,expected)
  }
  return delta
}

const reference = mode==='original' ? null : JSON.parse(await readFile(file('original'),'utf8'))
for (const speed of [1.5,3]) for (const moving of [0,1]) for (const brake of [false,true])
  for (const offset of [0,-.08,.08,-.25,.25]) {
    const test = { speed,moving,brake,offset }
    const pair = measure(test,2,false)
    let maxDelta = 0
    for (const [n,reverse] of [[2,true],[22,false],[22,true]])
      maxDelta = Math.max(maxDelta,compare(pair,measure(test,n,reverse),reverse))
    if (reference) {
      const base = reference[results.length]
      for (const key of Object.keys(test)) assert.equal(base[key],test[key])
      // Compare the same JSON representation, which omits undefined history.
      assert.deepEqual(JSON.parse(JSON.stringify(pair.data.first)),base.first)
    }
    results.push({ ...pair.data,maxDelta })
  }

await mkdir('artifacts/contact',{recursive:true})
await writeFile(file(mode),JSON.stringify(results)+'\n')
console.log(mode,results.length,'setups',results.filter(r=>!r.count).length,'misses',restored,'loaded restores')
console.log('Largest unrounded difference in N s',Math.max(...results.map(r=>r.maxDelta)))
