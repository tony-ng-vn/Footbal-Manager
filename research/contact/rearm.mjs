// Does a valid second request reach the leg after a withdrawal?
// The player stays still. The ball, including its escape, remains free.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir,writeFile } from 'node:fs/promises'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { regulation } from '../../src/eleven/formation.ts'
import { comparison } from './comparison.mjs'
import { runner,rolling,drill,request,withRunners } from './drills.ts'
import { limits } from './stroke.mjs'

const mode = process.argv[2]
assert(mode==='run-line' || mode==='run-rearm')
const { run,make } = await comparison(mode)
const digest = x=>hash('sha256',JSON.stringify(x))

function attempt({ swing,off,gap,flash },count,offset) {
  const p = runner(0,0)
  const d = withRunners({ players:[p],ball:rolling(.64,offset),seconds:1.2,
    command(_,t) {
      const k = Math.round(t*TICK_HZ)
      const active = k<off || k>=off+gap && (!flash || k===off+gap)
      return request({ x:0,y:0 },0,active?swing:0)
    },
  },count)
  const input = drill(d,2)
  input.options.period = { pitch:regulation,homeDirection:1,circle:regulation.circle,
    players:structuredClone(d.players),opening:0,startTick:0,score:[0,0] }
  const legs = new Map(), states = new Map(), path = [], drives = []
  input.options.motor = ()=>{
    const move = make(legs,states)
    let prior
    return (players,intents,...pitch)=>{
      const boots = move(players,intents,...pitch)
      const stage = states.get(p.id)?.stage
      if (prior!=='drive' && stage==='drive') {
        assert(intents[0].swing>0)
        drives.push(path.length)
      }
      prior = stage
      const b = boots[0]
      assert(b.x>=limits.back-1e-8 && b.x<=limits.end+1e-8)
      path.push([intents[0].swing,b.swing,b.x,stage])
      return boots
    }
  }
  const { replay,hits } = run(input,{ keep:()=>false })
  assert(hits.every(h=>h.player===p.id && h.mismatch===0))
  const strikes = hits.filter(h=>h.kind==='strike')
  const second = (off+gap)/TICK_HZ
  // With no gap this is one continuous command. A single-tick flash
  // may begin a draw. It cannot finish one and start another drive.
  const again = gap ? drives.find(j=>j*DT>=second) : undefined
  if (!gap || flash) {
    assert(drives.length<=1 && strikes.length<=1)
    assert.equal(again,undefined)
  }
  assert(drives.length<=2 && strikes.length<=drives.length)
  if (offset) assert(!hits.length)
  return { drives,again,ball:digest(replay.frames.map(f=>f.ball)),path:digest(path),order:digest(hits),
    contact:again===undefined ? undefined : strikes.find(h=>h.time>=again*DT)?.time }
}

const results = []
for (const swing of [2.7,4.5,7,9,12]) for (const off of [1,2,3,4,5,9]) {
  for (const gap of [0,1,2,3,6]) for (const flash of gap===1 ? [false,true] : [false]) {
    const spec = { swing,off,gap,flash }
    const centre = attempt(spec,1,0)
    for (const offset of [0,.25,1.5]) {
      const a = offset ? attempt(spec,1,offset) : centre
      assert.equal(a.path,centre.path)
      assert.deepEqual(attempt(spec,22,offset),a)
    }
    results.push({ ...spec,...centre })
  }
}
await mkdir('artifacts/contact',{recursive:true})
await writeFile('artifacts/contact/rearm-'+mode+'.json',JSON.stringify(results)+'\n')
const sustained = results.filter(r=>r.gap && !r.flash)
console.log(mode,sustained.length,'second requests,',sustained.filter(r=>r.again!==undefined).length,
  'drives,',sustained.filter(r=>r.contact!==undefined).length,'powered contacts')
