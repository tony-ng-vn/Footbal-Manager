// Rebuild the numeric section of the standalone report from the archived run.
// No training or internet connection is needed to read the resulting HTML.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { forward, type Network } from '../../../src/pass-model.ts'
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
const scenario = {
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
const summary = {groups,transfer,scenario,controls,audit,bce:snapshots.map((s:{bce:number})=>round(s.bce))}
const payload = JSON.stringify(summary).slice(0,-1) + ',"steps":[\n' + steps.map(s=>JSON.stringify(s)).join(',\n') + '\n]}'
const html = readFileSync('results.html','utf8')
const marker = /(<script id="data" type="application\/json">)[\s\S]*?(<\/script>)/
assert.ok(marker.test(html))
writeFileSync('results.html',html.replace(marker,'$1'+payload+'$2'))
