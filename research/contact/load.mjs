// Physical observations only. Never merge events or decide if a play is legal.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { DT,RADIUS } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { examples } from './cases.mjs'
import { comparison } from './comparison.mjs'
import { drill,withRunners,runner,rolling,request } from './drills.ts'

const study = import.meta.main && await comparison(process.argv[2])
const { bootHeight,give } = await import('../../src/small-match/ankle.ts')

const norm = v => Math.hypot(v.x,v.y,v.z)
const gap = (p,b) => Math.hypot(p.x-b.x,p.y-b.y)-contactDistance

// Recoil can return the ball to the same player between two 120 Hz samples.
// Walk the actual ordered knots. Test all members of one impact together.
export function loads({ hits,rows,resolved = hits }) {
  const history = new Map(), records = []
  let cursor = 0
  function measure(p,feet,at,source) {
    for (const [i,h] of history) {
      const d = gap(p,feet[i])
      h.samples++
      h.maxGap = Math.max(h.maxGap ?? -Infinity,d)
      h.maxZ = Math.max(h.maxZ ?? 0,p.z)
      if (!h.clear && (d>give || p.z>bootHeight)) h.clear = { time:at*DT,source,gap:d,z:p.z }
    }
  }
  for (const row of rows) {
    if (!row.start) history.clear()
    for (const { position,feet,fraction,frame,recoil } of row.boundaries) {
      const step = row.step+fraction
      if (frame) {
        measure(position,feet,step,'frame')
        continue
      }
      const first = resolved[cursor]
      const group = resolved.slice(cursor,cursor+first.simultaneous)
      cursor += group.length
      // A hitting foot's position at this collision belongs to neither
      // of the open intervals on its two sides.
      const before = group.map(h=>history.get(h.index))
      for (const h of group) history.delete(h.index)
      measure(position,feet,step,'other boot')
      for (const [j,h] of group.entries()) {
        const i = h.index, previous = before[j]
        assert.equal(h.step,row.step)
        assert.equal(h.fraction,fraction)
        assert.equal(h.simultaneous,group.length)
        assert(Math.abs(gap(position,feet[i])-h.gap)<1e-10)
        if (h.afterWhistle) continue
        const status = !previous ? 'first' : previous.clear ? 'separated' :
          previous.samples ? 'loaded' : 'unsampled'
        // Compare the private post-impact continuation with the actual
        // sweep that follows. Keep only consecutive steps of the same foot.
        const last = previous?.recoil
        if (last && previous.step===row.step-1) {
          const a = row.start[i], b = row.end[i]
          const vx = (b.x-a.x)/DT,vy = (b.y-a.y)/DT
          previous.next = { vx,vy,change:Math.hypot(vx-last.vx,vy-last.vy),
            displacement:Math.hypot(a.x-last.x,a.y-last.y) }
        }
        records.push({ event:h.eventIndex,time:h.time,player:h.player,kind:h.kind,
          travel:h.travel,response:h.response,normal:h.normal,normalMismatch:h.normalMismatch,
          status,previous,gap:h.gap,impulse:h.impulse,magnitude:norm(h.impulse),
          simultaneous:h.simultaneous,action:h.action })
        history.set(i,{ event:h.eventIndex,time:h.time,samples:0,kind:h.kind,
          step:h.step,recoil:recoil?.[i] })
      }
    }
    if (row.ball) measure(row.ball.position,row.boots,row.step+1,'endpoint')
    else history.clear()
  }
  assert.equal(cursor,resolved.length)
  assert.deepEqual(records.map(r=>r.event),hits.map(h=>h.eventIndex))
  return records
}

function summarize(records) {
  const loaded = records.filter(r=>r.status==='loaded')
  const first = records.filter(r=>r.status==='first')
  const returns = loaded.filter(r=>r.kind==='touch' && r.previous.kind==='touch' && r.previous.next)
    .map(r=>r.previous.next)
  const total = rows=>rows.reduce((sum,r)=>sum+r.magnitude,0)
  return {
    impulses:records.length,first:first.length,loaded:loaded.length,
    separated:records.filter(r=>r.status==='separated').length,
    unsampled:records.filter(r=>r.status==='unsampled').length,
    poweredWhileLoaded:loaded.filter(r=>r.kind==='strike').length,
    totalMagnitude:total(records),loadedMagnitude:total(loaded),
    returns:returns.length,maxChange:returns.length ? Math.max(...returns.map(r=>r.change)) : null,
    maxDisplacement:returns.length ? Math.max(...returns.map(r=>r.displacement)) : null,
  }
}

function pressure(opposed,cut) {
  const players = [runner(-1.5,0)]
  if (opposed) players.push(runner(1.5,0,Math.PI,0,1,4))
  return { players,ball:rolling(0,0),seconds:1.6,
    command(p,t) {
      return t<cut ? request({ x:p.team ? -6 : 6,y:0 },p.facing,0,'press') :
        request(p,p.facing,0,'hold')
    } }
}

// Execute the same request with different amounts of room for the ball.
// The post is 10 cm thick. The home team defends that goal in the edge test.
function restart(pitch,count,{ pace,room }) {
  const post = room !== undefined
  const x = post ? pitch.length/2-.05-RADIUS-room : 0
  const y = post ? pitch.goalWidth/2 : 0
  const actor = runner(x-1.5,y)
  const players = [actor,runner(18,7,Math.PI,0,1,7)]
  const ball = rolling(x,y), seconds = post ? 4 : 2.3
  const target = { x:x+(post ? .1 : 6),y }
  const command = (p,t)=>p.id===actor.id ? request(target,0,t<(post ? .6 : .5) ? pace : 0) :
    request(p,p.facing,0,'hold')
  const d = withRunners({ players,ball,seconds,command },count)
  // Keep the extra runners in their own half and outside the centre circle.
  const homeDirection = post ? -1 : 1
  for (const p of d.players.slice(players.length)) {
    p.x = (p.team ? 1 : -1)*homeDirection*Math.abs(p.x)
    p.y = Math.sign(p.y)*pitch.width/4
  }
  const { from,options } = drill({ ...d,command },2)
  delete from.last
  from.pending = { kind:post ? 'indirect' : 'kickoff',spot:{ x,y },team:0 }
  options.period = { pitch,score:[0,0],players:d.players,startTick:0,circle:pitch.circle,
    homeDirection,opening:0,offside:true }
  return { options,from }
}

if (study) {
  const [mode,...seeds] = process.argv.slice(2)
  const { run,make } = study
  const { simulate } = await import('../../src/small-match/engine.ts')
  const { makeBrain } = await import('../../src/small-match/player.ts')
  const { support } = await import('../../src/small-match/team.ts')
  await mkdir('artifacts/contact',{recursive:true})
  function inspect({ options,from }) {
    options.motor = ()=>make(new Map())
    const observation = run({ options,from:structuredClone(from) },{ boundaries:true })
    assert.deepEqual(observation.replay,simulate(options,{from}))
    const { frames,events,frameHits } = observation.replay
    const compared = events.map((e,i)=>{
      if (i===0 || e.kind!=='restart') return e
      // Extra runners can change who is nearest for a subsequent restart.
      // Check the taker in each roster and compare every other award field.
      const f = frames.find(f=>f.tick===Math.round(e.time*TICK_HZ))
      const team = f.players.filter(p=>p.team===e.team)
      const distance = p=>Math.hypot(p.x-e.position.x,p.y-e.position.y)
      assert.equal(distance(team.find(p=>p.id===e.player)),Math.min(...team.map(distance)))
      const { player,...award } = e
      return award
    })
    const provisional = observation.resolved.filter(h=>h.afterWhistle)
      .map(({ step,fraction,time,player,kind,afterWhistle })=>({ step,fraction,time,player,kind,afterWhistle }))
    return { records:loads(observation),events:compared,frameHits,provisional }
  }
  async function report(name,{ records,provisional }) {
    const summary = summarize(records)
    if (provisional.length) summary.afterWhistle = provisional.length
    const data = { summary,records }
    if (provisional.length) data.provisional = provisional
    console.log(name,JSON.stringify(summary))
    await writeFile('artifacts/contact/load-'+mode+'-'+name+'.json',JSON.stringify(data)+'\n')
  }
  async function paired(name,makeState,minimum) {
    const baseline = inspect(makeState(minimum))
    for (const count of [2,22]) {
      if (count!==minimum) assert.deepEqual(inspect(makeState(count)),baseline)
      // Keep the pre-drill last touch attached to the same person. Building a
      // new drill after reversing would change the initial control event.
      const reversed = makeState(count)
      reversed.from.players.reverse()
      reversed.from.boots.reverse()
      assert.deepEqual(inspect(reversed),baseline)
    }
    await report(name,baseline)
    return baseline.records
  }
  for (const name of ['soft','stationary','contest']) {
    const d = examples[name]
    await paired(name,n=>drill(withRunners(d,n)),d.players.length)
  }
  for (const opposed of [false,true]) {
    const label = opposed ? 'squeeze' : 'push'
    const run = (name,cut)=>paired(label+'-'+name,
      n=>drill(withRunners(pressure(opposed,cut),n),2),opposed ? 2 : 1)
    const drive = await run('drive',Infinity), brake = await run('brake',.45)
    const early = records=>records.filter(h=>h.time<.45)
    assert(early(drive).length)
    assert.deepEqual(early(drive),early(brake))
  }
  if (seeds.includes('--regulation')) {
    const { regulation } = await import('../../src/eleven/formation.ts')
    for (const pace of [.5,2,3,4,5,7]) {
      await paired('kick-'+pace,n=>restart(regulation,n,{ pace }),2)
    }
    for (const room of [.001,.015]) {
      await paired('post-'+room,n=>restart(regulation,n,{ room,pace:10 }),2)
    }
  }
  for (const seed of seeds.filter(x=>x!=='--regulation').map(Number)) {
    assert(Number.isSafeInteger(seed))
    const brain = makeBrain(support)
    await report(seed,inspect({ options:{ seed,brains:[brain,brain] } }))
  }
}
