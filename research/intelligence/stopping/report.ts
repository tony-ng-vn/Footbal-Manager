// Rebuild the numeric section of the standalone report from the archived run.
// No training or internet connection is needed to read the resulting HTML.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession } from '../../../src/possession.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { forward, type Network } from '../../../src/pass-model.ts'
import { attemptPower } from '../power/attempt.ts'
import { forecastTrial } from '../../../src/forecast-trial.ts'
import { defenseFor, trainingRuns } from '../../../src/stopping.ts'
import { scanTimings } from '../../../src/timing-traces.ts'

const saved = 'research/intelligence/stopping/results/'
const load = (name:string) => JSON.parse(readFileSync(name+'.json','utf8'))
const round = (v:number) => Number(v.toPrecision(8))
const audit = load(saved+'audit')
const original = load(saved+'scores-validation')
const extract = (key:string) => {
  const {received,gained,lost} = original.scores[key]
  return [received,gained,lost]
}
const controls = ['now','live36','live40','wait010','wait020','wait035','wait100','alwaysWait'].map(extract)
const groups = ['primary','long','intermediate','matched'].map(name=>{
  const {byRun,...group} = load(saved+'confirmation/'+name)
  for (const key of ['now','wait','opening','original','adaptive']) {
    const {received,clean,delayed,defender,vsNow,rescuedMulti} = group[key]
    group[key] = {received,clean,delayed,defender,rescuedMulti,vsNow}
  }
  return group
})
const transfer = ['original','added','unseen'].map(name=>load(saved+'transfer/'+name))

// All variants have exactly the same opening sight. Only #3's continuation changes.
const seed = 110010
const plays = trainingRuns.map(run=>scanTimings(seed,run))
const example = plays[trainingRuns.indexOf(defenseFor(seed))]
for (const play of plays) assert.deepEqual(play.x[0],example.x[0])
const trial = forecastTrial(seed,'Watch #3')
const stronger = attemptPower(passStart(seed),defenseFor(seed))
assert.equal(stronger.reader.swing,10.5)
assert.equal(stronger.tick,0)
assert.equal(stronger.end.control,'home-7')
assert.equal(stronger.end.touches[1].player,'home-7')
const power = load('research/intelligence/power/results/body-260000')
const others = load('research/intelligence/power/results/comparison').summaries
// A still diagram from each physical replay. Rotate to put the pass line
// horizontally and trim the long loose-ball path at the edge of the picture.
function diagram(slot:number, frames = recordPossession(passStart(seed),passOptions(decisionTicks[slot],defenseFor(seed)))) {
  const player = (i:number, shirt:number) => frames[i].frame.players.find(p=>p.number===shirt)!
  const ball = frames[0].frame.ball
  const mate = player(0,7)
  const angle = Math.atan2(mate.y-ball.y,mate.x-ball.x)
  function plot(p:{x:number,y:number}) {
    const x = p.x-ball.x, y = p.y-ball.y
    return [Math.round(88+40*(x*Math.cos(angle)+y*Math.sin(angle))),
      Math.round(153+40*(y*Math.cos(angle)-x*Math.sin(angle)))]
  }
  const [kick, touch] = frames.at(-1)!.touches
  assert.equal(kick.time,example.outcomes[slot].kickTime)
  const deflected = touch.player==='away-3'
  const index = deflected ? Math.round(touch.time*TICK_HZ) :
    frames.findIndex((s,i)=>plot(s.frame.ball)[0]>plot(player(i,3))[0]+12)
  assert.ok(index>0)
  const track = frames.slice(0,index+1).map((_,i)=>plot(player(i,3)))
  const path = [plot(kick.position)]
  for (const {frame} of frames) {
    if (frame.tick/TICK_HZ<=kick.time) continue
    if (frame.tick===Math.ceil(touch.time*TICK_HZ)) path.push(plot(touch.position))
    const xy = plot(frame.ball)
    if (xy[1]>290 || xy[1]<12 || frame.tick/TICK_HZ>touch.time+.56) break
    if (xy[0]!==path.at(-1)![0] || xy[1]!==path.at(-1)![1]) path.push(xy)
  }
  return {passer:plot(player(index,8)), receiver:plot(mate), track, path}
}
const scenario = {
  diagrams:[diagram(0),diagram(2),diagram(0,stronger.trace)],
  seed, selected:trial.selected, runs:plays.map(r=>r.y.join('')),
  outcomes:example.outcomes.map(o=>[round(o.kickTime!),o.clean?'clean':o.received?'rebound':
    o.intercepted?'defender':o.loose?'loose':'passer']),
}

// Each entry records one real step. Show one parameter's trace compactly.
// Both outputs are recalculated after updating the full model. The example contributes no training gradient.
const trace = 'artifacts/stopping/repeated-17/'
const {id,snapshots} = load(trace+'steps')
const steps:number[][] = []
let previous:string
function report(w:Network,hits:string,loss=0,gradient=0,m=0,v=0) {
  const [go,wait] = forward(w,[...example.x[0],1]).scores
  previous ??= hits
  let wins=0, losses=0
  for (let i=0; i<hits.length; i++) {
    if (hits[i] > previous[i]) wins++
    if (hits[i] < previous[i]) losses++
  }
  steps.push([hits.split('1').length-1,go,wait,loss,gradient,m,v,w.b2[1],wins,losses].map(round))
  previous = hits
}
report(snapshots[0].weights,snapshots[0].hits)
for (const s of snapshots.slice(1)) {
  const run = load(trace+'updates-'+s.epoch)
  assert.equal(run.id,id)
  assert.equal(run.lr,.01)
  assert.equal(run.batches.length,32)
  for (const b of run.batches) {
    assert.equal(b.step,steps.length)
    report(b.weights,b.hits,b.loss,b.gradient.at(-1),b.m.at(-1),b.v.at(-1))
  }
  const last = run.batches.at(-1)
  assert.deepEqual(last.weights,s.weights)
  assert.equal(last.hits,s.hits)
  assert.equal(steps.at(-1)![0],audit.history[s.epoch].received)
  assert.equal(s.stops[seed-110000],0)
}
assert.equal(steps.length,audit.batches+1)
// The pitch and timing controls share the same scenario. Embed it once, before the training history.
const pitch = {power:power.counts,others:[others.power,others.update],scenario}
const summary = {groups,transfer,controls,audit,bce:snapshots.map((s:{bce:number})=>round(s.bce))}
const payload = JSON.stringify(summary).slice(0,-1) + ',"steps":[\n' + steps.map(s=>JSON.stringify(s)).join(',\n') + '\n]}'
let html = readFileSync('results.html','utf8')
for (const [id,json] of Object.entries({plays:JSON.stringify(pitch), data:payload})) {
  const tag = `<script id="${id}" type="application/json">`
  const marker = new RegExp(tag+'[^<]*</script>', 'g')
  assert.equal(html.match(marker)?.length,1,`Expected one ${id} block`)
  html = html.replace(marker,()=>tag+json+'</script>')
}
writeFileSync('results.html',html)
