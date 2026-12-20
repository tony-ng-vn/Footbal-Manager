// Run in a period export with src/eleven. See receiving.md.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { DT } from '../../src/physics/types.ts'
import { comparison,motorFor,runUp } from './comparison.mjs'
import { closing } from './closing.mjs'
import { drill, request, rolling, runner, withRunners } from './drills.ts'

assert(existsSync(new URL('../../src/eleven/formation.ts',import.meta.url)),
  'Use the pinned period export in research/contact/receiving.md')
const { regulation:pitch } = await import('../../src/eleven/formation.ts')
const { possession } = await import('../../src/eleven/coaching.ts')
const { receiving } = await import('./receiving.mjs')
const [set,mode,...args] = process.argv.slice(2)
const trial = ['follow','run-line','run-rearm','run-body','turn-step','run-step'].includes(mode)
const { run,make,strikeUsesTravel } = await comparison(trial?mode:'original')
const { squadBrain } = await import('../../src/eleven/decisions.ts')
const { simulate } = await import('../../src/small-match/engine.ts')
const compareTurn = ['run-body','run-step','turn-step'].includes(mode)
assert(args.every(arg=>arg==='--save' || arg==='--finish' || (compareTurn && arg==='--react')))
const reference = args.includes('--react') && (mode==='turn-step'?motorFor('original'):await runUp('run-rearm'))
assert(['initial','varied','challenge','rolling','moving'].includes(set))
assert(trial || ['control','brake','taper','both'].includes(mode))
const save = args.includes('--save')
const finish = args.includes('--finish')
const follow = .5
const seconds = set==='challenge' ? 4.5 : 3.8
const steps = Math.round(seconds/DT)
const dir = 'artifacts/contact/receiving/'+set+(finish?'/extended':'')
mkdirSync(dir,{recursive:true})

function* openings() {
  if (set==='initial') {
    for (const vx of [-1.25,0,1.3,2.6,3.4]) {
      for (const lane of [0,-1.8,1.8]) yield { vx,lane }
    }
  } else if (set==='varied') {
    for (const sign of [-1,1]) for (const vx of [.9,2.1]) {
      for (const [y,vy,dist,pace,angle,number] of [[0,.52,.83,2.65,0,8],[.14,0,1.4,2.1,.23,6],
        [-.18,.35,1.07,1.3,0,10],[.06,-.54,1.12,2.4,-.27,8]]) {
        yield { vx,lane:sign*3.3,y:y*sign,vy:vy*sign,dist,pace,angle:sign*angle,number }
      }
    }
  } else if (set==='moving') {
    for (const pressure of ['open','inside']) for (const vx of [.55,1.65,2.85]) {
      for (const lane of [-2.65,4.25]) for (const across of [.30,-.38]) {
        const side = Math.sign(lane)
        yield { pressure,vx,lane,length:12,y:.12*side,vy:across*side,dist:1.26,
          pace:2.4,angle:.17*side,number:7,outlet:9 }
      }
    }
  } else if (set==='rolling') {
    for (const gap of [0,2.2,4.5]) for (const vx of [3.8,5.5,7.7,10.4]) {
      for (const [length,lane,approach,tilt,outlet] of [[3.2,0,0,0,9],[4.5,-.55,1.9,.33,10],[5.8,.82,2.6,-.43,11]]) {
        yield { vx,gap,length,lane,approach,tilt,outlet,dist:10.5,pace:0 }
      }
    }
  } else {
    for (const pressure of ['open','wide','inside']) for (const vx of [.6,1.8]) {
      for (const [length,lane,vy,angle,pace,number,outlet] of [[9,-2.2,.29,.14,.92,6,10],
        [12.5,2.8,-.32,-.1,2.1,8,9],[16,-3.6,.37,.07,1.5,10,11],[20,4.4,-.39,.29,2.8,8,9]]) {
        yield { vx,pressure,length,lane,vy,angle,pace,number,outlet }
      }
    }
  }
}

// In 'rolling' the prior passer holds. In other starts both teammates
// decide. An active marker always uses its own view and the same rule.
// Extra runners stay well clear. Their visibility can still alter decisions.
function opening({ vx,lane,y=0,vy=0,dist=.98,pace=1.65,angle=0,number=8,outlet=9,
  length=14,pressure='open',gap=0,approach=0,tilt=0 },sign,count,reverse,tape) {
  const x = -7, direction = sign===1 ? 0 : Math.PI
  const actor = runner((x-dist)*sign,0,direction+angle,pace,0,number)
  const target = runner((x+length)*sign,lane*sign,(sign===1?Math.PI:0)+tilt,approach,0,outlet)
  const open = pressure==='open' && !gap, flank = pressure==='wide'
  const side = Math.sign(lane)||1
  let marker
  if (open) marker = runner(-32*sign,29*sign,0,0,1,4)
  else if (gap) marker = runner((x+length*.66)*sign,-side*gap*sign,direction+side*Math.PI/2,1.2,1,4)
  else marker = runner((x+length*(flank ? .82 : .62))*sign,(lane*.7+(flank?6:-3)*side)*sign,
    direction-(flank?1:-1)*side*Math.PI/2,1.2,1,4)
  const players = [actor,marker,target]
  const active = new Set([target.id])
  if (set!=='rolling') active.add(actor.id)
  if (!open) active.add(marker.id)
  const base = withRunners({ players,seconds:seconds+(finish?follow:0),
    ball:rolling(x*sign,y*sign,vx*sign,vy*sign),command:p=>request(p,p.facing,0,'support') },count)
  for (const p of base.players.slice(players.length)) {
    p.x = sign*(-45+3*p.number)
    p.y = sign*(p.team?23:-23)
    p.facing = p.team?Math.PI:0
  }
  const {from,options} = drill(base,2)
  if (trial) options.motor = ()=>make(new Map())
  if (reverse) {
    from.players.reverse()
    from.boots.reverse()
  }
  options.period = { pitch,homeDirection:sign,circle:pitch.circle,players:structuredClone(from.players),
    opening:0,startTick:0,score:[0,0] }
  const observations = []
  options.brains = options.brains.map((standby,team)=>()=>{
    const wait = standby()
    let view
    const choose = squadBrain(team,sign,pitch,possession,new Map(),b=>{ view=b })()
    return sight=>{
      const {id} = sight.self
      if (!active.has(id)) return wait(sight)
      if (tape?.has(id)) return tape.get(id)[sight.tick]
      const intent = choose(sight)
      assert.equal(view.tick,sight.tick)
      const next = receiving(intent,view,mode==='brake'||mode==='both',mode==='taper'||mode==='both')
      if (save && !reverse && sign===1) observations.push(structuredClone({ id,view,requested:intent,applied:next }))
      return next
    }
  })
  return { from,options,actor,marker,target,observations }
}

const magnitude = v=>Math.hypot(v.x,v.y,v.z??0)
const digest = v=>hash('sha256',JSON.stringify(v))
const endsPlay = e=>['out','goal','offside','second-touch','restart'].includes(e.kind)

function inspect({replay,hits,rows},{actor,target}) {
  // A simultaneous group shares a time, never sort it by timestamp.
  const end = replay.events.findIndex(endsPlay)
  // Extra time can finish the observation of a touch, never add a pass or
  // a reception to the original window. Keep the two prefix hashes comparable.
  const ordered = hits.filter(h=>h.step<steps && (end<0 || h.eventIndex<end))
  if (strikeUsesTravel) assert(hits.every(h=>h.mismatch===0))
  const [a,next] = ordered
  const b = set==='rolling'?a:next
  const powered = a?.player===actor.id && a.kind==='strike'
  const pass = powered && a.action==='pass'
  // Preserve the original assessed sample by default. A physical arrival
  // in the final half second has too little follow-up to score control.
  const targetFirst = b?.player===target.id
  const met = (set==='rolling'||pass) && targetFirst
  const observed = targetFirst && (finish || b.time<=seconds-follow)
  const arrived = met && observed
  const result = {
    first:a?.player,kind:a?.kind,action:a?.action,time:a?.time,pass,met,arrived,
    next:next?.player,at:b?.time,release:a && digest({ ...a,index:undefined }),
    order:digest(ordered.map(({index,...h})=>h)),path:digest(rows.slice(0,steps).map(r=>r.ball)),
  }
  // A released swing can keep moving after the decision changes. Keep
  // these physical arrivals distinct from a still-requested pass.
  if (reference) result.reached = (set==='rolling'||powered) && observed
  if (!arrived) return result
  const { index:i,step } = b
  const later = replay.events.slice(b.eventIndex+1,end<0?undefined:end+1).filter(e=>e.time<=b.time+follow+1e-10)
  const stop = later.find(e=>e.player!==target.id || e.kind!=='touch')
  const control = stop?.kind==='control' && stop.player===target.id
  const prior = stop?later.slice(0,later.indexOf(stop)):later
  // Continuation of a recoil inside a step is separate from the retained
  // endpoints. This is a step-to-step change in sweep velocity in m/s.
  let jump = 0
  for (const r of rows.slice(step,step+Math.round(follow/DT))) {
    if (end>=0 && r.step*DT>=replay.events[end].time) break
    const prev = rows[r.step-1]
    if (!r.start || !prev?.start) continue
    const dx = r.end[i].x-r.start[i].x-(prev.end[i].x-prev.start[i].x)
    const dy = r.end[i].y-r.start[i].y-(prev.end[i].y-prev.start[i].y)
    jump = Math.max(jump,Math.hypot(dx,dy)/DT)
  }
  const q = rows[step], p = q.players[i], v = b.outgoing.velocity
  return { ...result, control, clean:control && !prior.length, prior:prior.length,
    repeat:later.filter(e=>e.kind==='touch'&&e.player===target.id).length, controlTime:control?stop.time:undefined,
    jump, actionAtTouch:b.action, gap:b.gap, impulse:magnitude(b.impulse),
    originalSpeed:magnitude(b.incident.velocity),exit:Math.hypot(v.x,v.y),vertical:v.z,
    relative:Math.hypot(v.x-p.vx,v.y-p.vy),closing:closing(q,b),firstError:a.mismatch }
}

function commands(frames,actors) {
  const tape = new Map()
  for (const [i,p] of frames[0].players.entries()) {
    if (!actors || actors.has(p.id)) tape.set(p.id,frames.map(f=>f.intents[i]))
  }
  return tape
}

// Replay the previous motor's requests in the same roster. Release one
// decision stream at a time. A player can react only to their own view.
function reactions(play,live) {
  const original = play(22,false,undefined,reference)
  const { frames,events } = original.data.replay
  const { actor,marker,target } = original.input
  const roles = new Map([[actor.id,'passer'],[marker.id,'marker'],[target.id,'receiver']])
  const tape = commands(frames,roles)
  assert.equal(tape.size,roles.size)
  const repeat = play(22,false,tape,reference)
  assert.deepEqual(repeat.result,original.result)
  assert.deepEqual(repeat.data.replay.events,events)
  const ids = [...roles.keys()]
  const choices = { original:original.result }
  const all = (1<<ids.length)-1
  for (let mask=0;mask<all;mask++) {
    const kept = new Map(tape), fresh = []
    for (const [i,id] of ids.entries()) if (mask & (1<<i)) {
      kept.delete(id)
      fresh.push(roles.get(id))
    }
    const test = play(22,false,kept)
    choices[fresh.join('+') || 'held'] = test.result
    for (const f of test.data.replay.frames) {
      for (const [i,p] of f.players.entries()) {
        if (kept.has(p.id)) assert.deepEqual(f.intents[i],kept.get(p.id)[f.tick])
      }
    }
  }
  choices.live = live.result
  return choices
}

const results=[]
const start = process.cpuUsage()
for (const [j,spec] of [...openings()].entries()) for (const sign of [1,-1]) {
  const play = (n,reverse=false,tape,override)=>{
    const input = opening(spec,sign,n,reverse,tape)
    if (override) input.options.motor = ()=>override(new Map())
    const data = run(input,{boundaries:save})
    return { data,result:inspect(data,input),input }
  }
  const base = play(3)
  const {frames,events} = base.data.replay
  const isolated = opening(spec,sign,3,false)
  const direct = simulate(isolated.options,{from:isolated.from})
  assert.deepEqual(direct.events,events)
  assert.deepEqual(direct.frames,frames)
  // Reverse only after the prior touch is fixed. Player IDs and ordered
  // impulses survive a permutation, the local array index changes.
  assert.deepEqual(play(3,true).result,base.result)
  const tape = commands(frames)
  // Check the actuator at identical requests before allowing new observations.
  const held = play(22,false,tape)
  assert.deepEqual(held.result,base.result)
  for (const [i,r] of held.data.rows.entries()) {
    const ref = base.data.rows[i]
    for (const field of ['players','boots']) assert.deepEqual(r[field]?.slice(0,3),ref[field])
  }
  const free = play(22)
  const react = reference && sign===1 ? reactions(play,free) : undefined
  results.push({ j,sign,spec,small:base.result,free:free.result,react })
  if (save && sign===1) for (const {data,input} of [base,free]) {
    const {rows,hits,replay} = data
    const file = dir+'/'+mode+'-'+j+'-'+input.from.players.length
    writeFileSync(file+'.json.gz',gzipSync(JSON.stringify({spec,observations:input.observations,rows,hits,
      frames:replay.frames,events:replay.events}),{level:1}))
  }
}
writeFileSync(dir+'/'+mode+'.json',JSON.stringify(results)+'\n')
if (reference) {
  const cases = results.filter(r=>r.sign===1)
  console.table(Object.keys(cases[0].react).map(choice=>{
    const rows = cases.map(v=>v.react[choice])
    const count = field=>rows.filter(v=>v[field]).length
    return { choice, reached:count('reached'), receiverTouched:count('met'), assessed:count('arrived'), clean:count('clean'),
      repeats:rows.reduce((n,v)=>n+(v.repeat??0),0) }
  }))
}
for (const key of ['small','free']) {
  const z = results.filter(r=>r.sign===1).map(r=>r[key])
  const sum = k=>z.reduce((n,r)=>n+Number(r[k]||0),0)
  console.log(key,z.length,'starts, excluding rotations',{ pass:sum('pass'), receiverTouched:sum('met'),
    assessed:sum('arrived'), control:sum('control'), clean:sum('clean'), repeat:sum('repeat') })
}
console.log(set,mode,results.length,'starts, CPU s',Object.values(process.cpuUsage(start)).reduce((a,b)=>a+b)/1e6)
