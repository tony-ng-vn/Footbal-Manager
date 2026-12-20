// Paired commands. One ball under a backpedalling boot and a moving ball
// arriving from in front. The angle is a request, never a collision target.
import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { hash } from 'node:crypto'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { motor } from '../../src/small-match/movement.ts'
import { recorder } from './recorder.mjs'
import { closing } from './closing.mjs'
import { loads } from './load.mjs'
import { turning } from './turning.mjs'
import { examples } from './cases.mjs'
import { drill, runner, request, rolling, receive, oblique, withRunners } from './drills.ts'

const one = process.argv.includes('--step')
const reversals = process.argv.includes('--reverse')
const run = await recorder(), limited = await turning(one?'step':'tick')
const { simulate } = await import('../../src/small-match/engine.ts')
const { bootHeight } = await import('../../src/small-match/ankle.ts')
const regulation = process.argv.includes('--regulation') && (await import('../../src/eleven/formation.ts')).regulation
const fresh = process.argv.includes('--varied')
const store = process.argv.includes('--save')
const digest = value=>hash('sha256',JSON.stringify(value))
const folder = 'artifacts/contact/turns-'+(reversals?'reverse-':'')+(one?'step-':'')+
  (fresh?'varied':'initial')+(regulation?'-full':'')
await mkdir(folder,{recursive:true})
const norm = p=>Math.hypot(p.x,p.y,p.z??0)
const distance = (p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
let restored = 0

function backing(front,pace,offset,cut,amount) {
  const p = { ...runner(0,0),vx:-pace,speed:pace }
  const ball = front ? rolling(.81,offset,-pace-1.7) : rolling(.135,offset)
  return { players:[p],seconds:.7,ball,command(_,t) {
    const q = request({x:front ? -.42 : -.36,y:0},t>=cut ? amount : 0)
    return { ...q,action:front ? 'receive' : 'carry',swing:front ? 0 : 2.7 }
  } }
}

function observe(d,n,make,reverse,tape) {
  const fixed = (p,t)=>tape ? tape.get(p.id)[Math.round(t*TICK_HZ)] : d.command(p,t)
  const {options,from} = drill(withRunners({...d,command:fixed},n),2)
  if (reverse) {
    from.players.reverse()
    from.boots.reverse()
  }
  if (regulation) options.period = { pitch:regulation,players:structuredClone(from.players),startTick:0,
    score:[0,0],opening:0,homeDirection:1,circle:regulation.circle }
  const legs = new Map()
  options.motor = ()=>make(legs)
  const sample = run({options,from:structuredClone(from)},{legs,boundaries:true})
  const {hits,rows,replay} = sample
  const ids = d.players.map(p=>p.id)
  const orders = new Map(ids.map(id=>{
    const i = from.players.findIndex(p=>p.id===id)
    return [id,replay.frames.map(f=>f.intents[i])]
  }))
  if (tape) assert.deepEqual(orders,tape)
  // The 20 Hz picture carries a heading but no angular rate. Resume a
  // nonzero turn using the actual motor memory and the recorded requests.
  if (make===limited && n===2 && !reverse) {
    legs.clear()
    let split
    const direct = simulate(options,{from,before(state) {
      const field = one?'turnStep':'rate'
      if (!split && state.tick<replay.frames.length-1 && ids.some(id=>Math.abs(legs.get(id)?.[field])>1e-6))
        split = structuredClone({state,legs})
    }})
    assert.deepEqual(direct,replay)
    if (split) {
      const tail = simulate({...options,motor:()=>make(split.legs)},{from:split.state})
      assert.deepEqual(tail.frames,replay.frames.slice(split.state.tick))
      assert.deepEqual(tail.events,replay.events.slice(split.state.eventCount))
      restored++
    }
  }
  let rate=0,change=0,jump=0,clear=Infinity,peakSpeed=0,peakTurn=0,peakPassive=0
  const previous = new Map()
  for (const r of rows) for (const [i,p] of r.players.entries()) {
    if (!ids.includes(p.id)) continue
    const yaw = (p.facing-r.before[i].facing)/DT
    rate = Math.max(rate,Math.abs(yaw))
    const last = previous.get(i)
    change = Math.max(change,Math.abs(yaw-(last?.yaw??0)))
    const v = r.start && {x:(r.end[i].x-r.start[i].x)/DT,y:(r.end[i].y-r.start[i].y)/DT}
    if (v && last?.v) jump = Math.max(jump,distance(v,last.v))
    if (v) peakSpeed = Math.max(peakSpeed,norm(v))
    previous.set(i,{ yaw,v })
    if (r.ball && r.ball.position.z<=bootHeight) clear = Math.min(clear,distance(r.boots[i],r.ball.position)-contactDistance)
  }
  assert(rate<6+1e-8)
  if (make===limited) assert(change<(one?6:1)+1e-8)
  for (const h of hits) if (h.kind==='touch') {
    assert.equal(h.mismatch,0)
    peakPassive = Math.max(peakPassive,norm(h.impulse))
    peakTurn = Math.max(peakTurn,closing(rows[h.step],h).turn)
  }
  const first=hits[0], speed = first && norm(first.outgoing.velocity)
  const records = loads(sample)
  const count = key=>records.filter(r=>r.status===key).length
  const summary = {count:hits.length,fresh:count('first'),loaded:count('loaded'),
    separated:count('separated'),unsampled:count('unsampled'),
    repeated:records.filter(r=>r.time===r.previous?.time).length,
    player:first?.player,kind:first?.kind,time:first?.time,speed,
    powered:hits.filter(h=>h.kind==='strike').length,peakPassive,peakTurn,
    magnitude:hits.reduce((s,h)=>s+norm(h.impulse),0),rate,change,jump,peakSpeed,clear,
    path:digest(rows.map(r=>r.ball)),requests:digest([...orders]),
    order:digest(hits.map(h=>[h.player,h.kind,h.time,h.total])) }
  return { summary,orders, data:{hits,rows,frames:replay.frames} }
}

const starts=[]
if (reversals) {
  // Start with the existing reception. Ask to face one lane for a decision,
  // then the opposite lane. The requests do not depend on the ball or solver.
  for (const sign of [-1,1]) for (const pace of (fresh?[.3,1.35]:[0,.8])) {
    for (const tick of (fresh?[7,10,12]:[6,9,11])) for (const offset of (fresh?[-.125,.055,.17,.56]:[-.1,0,.14,.56])) {
      const d = receive(pace,0,sign*offset), base = d.command
      const angle = sign*(fresh ? .41 : .62)
      d.command = (p,t)=>({ ...base(p,t),facing:t<tick/TICK_HZ ? 0 : t<(tick+1)/TICK_HZ ? angle : -angle })
      starts.push({ id:['reverse',sign,pace,tick,offset].join('/'),d })
    }
  }
} else {
  for (const front of [false,true]) for (const sign of [-1,1]) {
    const pace = front ? (fresh ? 1.16 : 1.6) : (fresh ? .94 : .75)
    const amplitude = fresh ? .34 : .55
    for (const t of fresh ? [.05,.2,.3] : [.1,.15,.25]) for (const y of [0,.08,.56]) {
      starts.push({id:[front?'front':'back',sign,t,y].join('/'),d:backing(front,pace,y,t,amplitude*sign)})
    }
  }
  if (!fresh) for (const [id,d] of Object.entries(examples)) starts.push({id,d})
  for (const sign of [-1,1]) for (const degrees of fresh?[9,24,53]:[5,15,30,45]) {
    const angle=sign*degrees*Math.PI/180
    starts.push({id:'angled/'+(sign*degrees),d:oblique(angle)})
    starts.push({id:'receive/'+(sign*degrees),d:receive(fresh ? .6 : 0,angle,sign*(fresh ? .09 : .05))})
  }
}

const results=[]
for(const [j,{id,d}] of starts.entries()) {
  const original=observe(d,2,motor,false)
  const candidate=observe(d,2,limited,false,original.orders)
  const toCheck=j%7===0 ? [[2,true],[3,false],[6,false],[22,true]]:[[22,false]]
  for(const [n,reverse] of toCheck){
    for(const [make,expected] of [[motor,original],[limited,candidate]]) {
      const actual=observe(d,n,make,reverse,original.orders)
      assert.deepEqual(actual.summary,expected.summary,id+' '+n)
    }
  }
  const a=original.summary,b=candidate.summary
  assert.equal(a.requests,b.requests)
  if (id.endsWith('/0.56') || id==='miss'||id==='unreachable') assert.equal(a.count+b.count,0)
  if (['soft','contest','stationary'].includes(id)) assert.deepEqual(a,b)
  if(store) await writeFile(folder+'/'+j+'.json',JSON.stringify([original.data,candidate.data]))
  results.push({id,n:toCheck.length+1,a,b})
}
await writeFile(folder+'/summary.json',JSON.stringify(results)+'\n')
console.log(folder,results.length,'starts',results.reduce((s,r)=>s+r.n*2,0),'paired executions,',restored,'turns restored')
for (const arm of ['a','b']) {
  const rows=results.map(r=>r[arm])
  const sum=key=>rows.reduce((s,r)=>s+r[key],0)
  console.log(arm==='a'?'original':'limited',{
    touched:rows.filter(r=>r.count).length,firstPowered:rows.filter(r=>r.kind==='strike').length,
    impulses:sum('count'),loaded:sum('loaded'),separated:sum('separated'),unsampled:sum('unsampled'),
    sameTimeSameBoot:sum('repeated'),peakVelocityChange:Math.max(...rows.map(r=>r.jump)),
    minimumGap:Math.min(...rows.map(r=>r.clear)),totalMagnitude:sum('magnitude') })
}
