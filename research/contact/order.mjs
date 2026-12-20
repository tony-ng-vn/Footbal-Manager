// Two versions of a physical start differ only in the active roster order.
// Include commands, unrounded impulses and published credit in the check.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir,writeFile } from 'node:fs/promises'
import { MASS } from '../../src/physics/types.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { converge,drill,withRunners } from './drills.ts'
import { recorder } from './recorder.mjs'

const [panel,label,...args] = process.argv.slice(2)
assert(['squeeze','moving','later'].includes(panel) && /^[a-z0-9-]+$/.test(label??''))
assert(args.length===0 || (args.length===1 && ['--regulation','--offside'].includes(args[0])))
const offside = args[0]==='--offside'
const run = await recorder()
const { simulate } = await import('../../src/small-match/engine.ts')
const pitch = args.length && (await import('../../src/eleven/formation.ts')).regulation
const digest = x=>hash('sha256',JSON.stringify(x))
const orders = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]

function* starts() {
  if (panel==='squeeze') {
    for (const spin of [false,true])
      for (const drift of [0,.1,.15,.2,.24,.3,.5,.6,.7,.95,1,1.1,1.2,1.3,1.5,1.75,2])
        for (const pace of [.1,.2,.3,.5,.8,1,1.2,1.5,1.8,2,2.2,2.5,2.7,3,3.3,3.5,4])
          if (pace>drift && drift+pace<=6)
            yield { count:2,pace,drift,spin,angle:0,gap:0,shift:0 }
  } else if (panel==='moving') {
    for (const count of [2,3]) for (const angle of [0,.17,1.12,-2.82])
      for (const pace of [.83,1.71,2.94]) for (const gap of [.004,.038])
        for (const [shift,drift] of [[0,0],[.061,0],[.57,0],[0,.275]])
          yield { count,pace,drift,spin:true,angle,gap,shift }
  } else {
    // Separate later sample. Start further from the ball with sidespin.
    for (const count of [2,3]) for (const angle of [.392,-1.64,2.41])
      for (const pace of [1.83,2.57])
        for (const [shift,drift] of [[0,0],[0,-.29],[.087,.3],[.62,.15]])
          yield { count,pace,drift,spin:true,angle,gap:.09,shift }
  }
}

function measure(d,size,order,direct=false,rotate=false,calls) {
  const { from,options } = drill(withRunners(d,size),2)
  // Establish the same prior touch before changing array indices.
  const n = order.length
  for (const key of ['players','boots']) {
    const group = from[key]
    from[key] = [...order.map(i=>group[i]),...group.slice(n)]
  }
  if (pitch && size===22) options.period = { pitch,circle:pitch.circle,score:[0,0],
    opening:0,startTick:0,homeDirection:1,players:structuredClone(from.players),offside }
  const ranks = []
  const {replay,hits,rows,resolved} = run({options,from:structuredClone(from)},{ranks})
  if (!offside) assert.equal(hits.length,resolved.length)
  if (calls) for (const {offset,strengths} of ranks) {
    const group = resolved.slice(offset,offset+strengths.length)
    // A whistle can end the published list inside one solve. Its public
    // clock and the private continuation convert to seconds differently.
    assert(group.every(h=>h.step===group[0].step && h.fraction===group[0].fraction &&
      h.simultaneous===strengths.length))
    assert(strengths.every((v,i)=>Number.isFinite(v) && (i===0 || v>=strengths[i-1])))
    calls.push({ step:group[0].step,fraction:group[0].fraction,
      time:group[0].time,event:group[0].eventIndex,
      ...(offside ? {played:group.filter(h=>h.eventIndex!==undefined).length} :
        {finalTeam:from.players[group.at(-1).index].team}),
      order:group.map(h=>h.player),strengths,
      gapNewtonSeconds:(strengths.at(-1)-strengths.at(-2))*MASS })
  }
  if (direct) assert.deepEqual(simulate(options,{from}),replay)
  const { frames,events } = replay
  // Period recordings may include a request tick. Validate it before
  // comparing with the same events on builds and pitches without it.
  for (const h of hits) {
    const tick = events[h.eventIndex].decisionTick
    if (tick!==undefined) assert.equal(tick,rows[h.step].commandTick)
  }
  const indices = d.players.map((_,i)=>order.indexOf(i))
  return {
    total:hits.length,first:hits[0]?.time,largest:Math.max(0,...hits.map(h=>h.simultaneous)),
    impacts:digest(hits.map(({index,...h})=>h)),
    credit:digest(hits.map(h=>[h.kind,h.player])),
    last:digest(hits.filter((h,i)=>hits[i+1]?.time!==h.time).map(h=>h.player)),
    events:digest(events.map(({decisionTick,...e})=>e)),
    ...(offside ? {
      whistle:JSON.stringify(events.filter(e=>e.kind==='offside').map(e=>[e.time,e.team,e.player])),
      after:resolved.length-hits.length,
    } : {}),
    ball:digest(rows.map(({ball})=>{
      if (!rotate) return ball
      const b = structuredClone(ball)
      for (const v of [b.position,b.velocity,b.spin]) {
        v.x = -v.x
        v.y = -v.y
      }
      return b
    })),
    actors:digest(frames.map(f=>indices.map(i=>[f.players[i],f.boots[i],f.intents[i]]))),
  }
}

const cpu = process.cpuUsage(), records = []
let overlapping = 0
for (const spec of starts()) {
  const d = converge({...spec,seconds:panel==='squeeze' ? .05 : .25,sidespin:panel==='later' ? 7.3 : 0})
  const { boots } = drill(d,2).from
  const b = d.ball.position
  if (boots.some(p=>Math.hypot(p.x-b.x,p.y-b.y)<contactDistance-1e-12)) {
    overlapping++
    continue
  }
  const roster = spec.count===3 ? orders : [[0,1],[1,0]]
  const calls = roster.map(()=>[])
  const samples = roster.map((perm,i)=>measure(d,offside ? 22 : spec.count,perm,i===0,false,calls[i]))
  // Check every moving start and the shared-speed examples at scale.
  if (!offside && (panel!=='squeeze' || (spec.pace===2.7 && [.5,.6].includes(spec.drift)))) {
    for (const size of [3,6,22]) for (const i of [0,roster.length-1])
      if (size>spec.count) assert.deepEqual(measure(d,size,roster[i]),samples[i])
  }
  const first = samples[0]
  const changed = Object.keys(first).filter(k=>samples.some(v=>v[k]!==first[k]))
  let rotated
  if (!offside && panel==='squeeze') {
    const back = converge({...spec,angle:Math.PI,drift:-spec.drift,seconds:d.seconds})
    const opposite = measure(back,spec.count,roster[0],false,true)
    rotated = ['total','first','credit','last','ball'].filter(k=>opposite[k]!==first[k])
  }
  records.push({spec,first,changed,rotated,calls})
}
const different = Object.fromEntries(Object.keys(records[0].first).map(k=>
  [k,records.filter(x=>x.changed.includes(k)).length]))
const summary = {panel,starts:records.length,overlapping,misses:records.filter(r=>!r.first.total).length,
  simultaneous:records.filter(r=>r.first.largest>1).length,different,
  rotated:records.filter(r=>r.rotated?.length).length,
  cpuSeconds:Object.values(process.cpuUsage(cpu)).reduce((a,b)=>a+b)/1e6}
await mkdir('artifacts/contact',{recursive:true})
const name = 'artifacts/contact/order-'+panel+'-'+label+(offside ? '-offside' : '')
await writeFile(name+'.json',JSON.stringify(records)+'\n')
console.log(JSON.stringify(summary))
