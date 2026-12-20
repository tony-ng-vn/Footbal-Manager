// Change only execution. Freeze each request stream and the entire physical
// state at its onset. The live controller never receives a future command.
import assert from 'node:assert/strict'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { serialize,deserialize } from 'node:v8'
import { TICK_HZ } from '../../src/types.ts'
import { comparison } from './comparison.mjs'
import { screen } from './reach.mjs'

const [mode,...args] = process.argv.slice(2)
const { run,make,strikeUsesTravel } = await comparison(mode)
const examine = args.includes('--load') ? await import('./load.mjs') : undefined
const { play } = await import('../../src/small-match/index.ts')
const { checkpoints } = await import('../small-match/release/trials.ts')
const directory = 'artifacts/contact'
await mkdir(directory,{recursive:true})

function freeze(seed) {
  const replay = play(seed)
  const onsets = []
  for (const f of replay.frames) {
    for (const [i,q] of f.intents.entries()) {
      if (!q.swing || replay.frames[f.tick-1]?.intents[i].swing) continue
      onsets.push({ tick:f.tick,i })
    }
  }
  const states = checkpoints(seed,new Set(onsets.map(o=>o.tick)))
  const trials = []
  const skipped = { midSwing:0,short:0 }
  for (const { tick,i } of onsets) {
    const { state:from,legs } = states.get(tick)
    // The new stroke has no counterpart in the old state. Require a cold
    // start for every actor so a partially completed stroke is never lost.
    if (from.spent.size || [...legs.values()].some(g=>g.swing || g.preparationSteps) ||
        replay.frames[tick-1]?.intents.some(q=>q.swing)) {
      skipped.midSwing++
      continue
    }
    if (tick+TICK_HZ>=replay.frames.length) {
      skipped.short++
      continue
    }
    const frames = replay.frames.slice(tick,tick+TICK_HZ+1)
    const later = frames.findIndex((f,k)=>k && f.intents[i].swing && !frames[k-1].intents[i].swing)
    if (later>=0) frames.length = later+1
    const seconds = frames.at(-1).tick/TICK_HZ
    const events = replay.events.slice(from.eventCount).filter(e=>e.time<seconds-1e-9)
    trials.push({ tick,i,from,legs,frames,seconds,events })
  }
  return { seed,trials,skipped }
}

function compare({ tick,i,from,legs,frames,seconds,events },seed,details) {
  const p = frames[0].players[i], q = frames[0].intents[i]
  const order = new Map(frames[0].players.map((p,j)=>[p.id,j]))
  const brain = () => input=>frames[input.tick-tick].intents[order.get(input.self.id)]
  const options = { seed,seconds,brains:[brain,brain],motor:()=>make(legs) }
  const sample = run({ options,from },{ legs,boundaries:!!examine })
  const { hits,replay,rows } = sample
  if (mode==='original') {
    assert.deepEqual(replay.events.filter(e=>e.time<seconds-1e-9),events)
    assert.deepEqual(replay.frames.map(f=>[f.ball,f.boots]),frames.map(f=>[f.ball,f.boots]))
  }
  assert.deepEqual(replay.frames.map(f=>f.players),frames.map(f=>f.players))
  const stop = replay.events.find(e=>e.kind==='out'||e.kind==='goal'||e.kind==='offside')?.time ?? Infinity
  if (examine) {
    const records = examine.loads(sample).filter(h=>h.time<=stop)
    details.push({ tick,id:p.id,eventBase:from.eventCount,records })
  }
  const first = hits.find(h=>h.time<=stop)
  const group = first ? hits.slice(hits.indexOf(first),hits.indexOf(first)+first.simultaneous) : []
  const own = group.find(h=>h.player===p.id)
  const outcome = own?.kind ?? (first ? 'other' : 'none')
  const h = own ?? first
  // Only screen the requester's powered first contact. Either hip could
  // supply it. A higher ceiling means the leg needs less vertical drop.
  const fit = outcome==='strike' ? screen(rows,own) : undefined
  const speed = v=>Math.hypot(v.x,v.y,v.z)
  const powered = hits.filter(h=>h.time<=stop && h.player===p.id && h.kind==='strike')
  assert(powered.length<=1,'More than one powered contact on a single request')
  if (strikeUsesTravel) assert(hits.every(h=>h.mismatch===0))
  let min = Infinity, max = -Infinity
  for (const r of rows) {
    if (r.step>(first?.step??Infinity)) break
    const a = r.players[i],b = r.raw[i]
    const reach = Math.hypot(a.x-b.x,a.y-b.y)
    min = Math.min(min,reach)
    max = Math.max(max,reach)
  }
  return { seed,tick,id:p.id,action:q.action,restart:frames[0].restart?.kind,
    request:q.swing,outcome,min,max,first:h?.time,who:h?.player,contacts:group.length,
    powered:powered[0]?.time,
    boot:h && speed(h.travel),response:h && speed(h.response),out:h && speed(h.outgoing.velocity),
    discrepancy:h?.mismatch,gap:h?.gap,
    hipCeiling:fit && Math.max(...fit.strike.map(s=>s.hipCeiling ?? 0)),
    relativeSpeed:fit?.relativeSpeed }
}

for (const seed of args.filter(a=>a!=='--load').map(Number)) {
  assert(Number.isSafeInteger(seed))
  const file = directory+'/openings-'+seed+'.bin'
  if (mode==='original') await writeFile(file,serialize(freeze(seed)))
  const { trials,skipped } = deserialize(await readFile(file))
  const details = []
  const results = trials.map(t=>compare(structuredClone(t),seed,details))
  const counts = Object.groupBy(results,r=>r.outcome)
  const reference = mode==='original' ? results :
    JSON.parse(await readFile(directory+'/windows-original-'+seed+'.json','utf8'))
  const key = r=>[r.seed,r.tick,r.id,r.action,r.request]
  assert.deepEqual(results.map(key),reference.map(key))
  // Passive recoil changes only what happens after an initial collision.
  const first = x=>[x.outcome,x.who,x.first,x.contacts,x.boot,x.response,x.out,x.gap]
  if (mode==='recoil') assert.deepEqual(results.map(first),reference.map(first))
  let gains = 0, losses = 0
  for (const [j,r] of results.entries()) {
    const before = reference[j].outcome==='strike', after = r.outcome==='strike'
    if (after && !before) gains++
    if (before && !after) losses++
  }
  console.log(mode,seed,results.length,'attempts',skipped,'excluded',
    Object.fromEntries(Object.entries(counts).map(([k,rows])=>[k,rows.length])),{gains,losses})
  await writeFile(directory+'/windows-'+mode+'-'+seed+'.json',JSON.stringify(results)+'\n')
  if (examine) await writeFile(directory+'/loads-'+mode+'-'+seed+'.json',JSON.stringify(details)+'\n')
}
