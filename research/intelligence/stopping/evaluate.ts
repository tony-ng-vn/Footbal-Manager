// Read the stored trajectories once for every comparison. No fitting here.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { choose, predict, timings, type Network } from '../../../src/pass-model.ts'
import { decisionTicks } from '../../../src/possession.ts'
import { trainingRuns } from '../../../src/stopping.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { ceiling } from './ceiling.ts'
import { decide, type Frozen } from './policies.ts'
import type { Row } from './measure.ts'

const dir = 'artifacts/stopping/'
const load = (file:string) => JSON.parse(readFileSync(dir + file + '.json','utf8'))
const { fixed, models } = load('frozen') as Frozen
Object.assign(models, load('challengers'))
const old: Network = JSON.parse(readFileSync('research/intelligence/checkpoints/best.json','utf8'))
const round = (n:number) => Math.round(n*1e6)/1e6
const sum = (a:number[]) => a.reduce((s,x) => s+x,0)
const mean = (a:number[]) => sum(a) / a.length
const slots = decisionTicks.length
const legacy = slots + 1
const expired = slots
const ticks = [...decisionTicks, NaN, timings[1]]
function result(row:Row, slot:number) {
  if (slot === legacy) return row.legacy
  if (slot === expired) return row.expired
  return row.outcomes[slot]
}

function summarize(rows:Row[], take:number[]) {
  const outcomes = rows.map((r,i) => result(r,take[i]))
  const kicked = outcomes.flatMap(o => o.kickTime === null ? [] : [o.kickTime])
  const starts = take.filter(t => t !== expired)
  const received = outcomes.filter(o => o.received).length
  const gains = rows.filter((r,i) => !r.y[0] && outcomes[i].received)
  const lost = rows.filter((r,i) => r.y[0] && !outcomes[i].received).length
  assert.equal(received, rows.filter(r => r.y[0]).length + gains.length - lost)
  return {
    received, gained:gains.length, lost,
    rescuedOnGrid:gains.filter(r => r.y.includes(1)).length,
    rescuedMulti:gains.filter(r => !r.y[1] && r.y.includes(1)).length,
    clean:outcomes.filter(o => o.clean).length, intercepted:outcomes.filter(o => o.intercepted).length,
    retained:outcomes.filter(o => o.retained).length, loose:outcomes.filter(o => o.loose).length,
    kicks:kicked.length, meanKickSeconds:kicked.length ? round(mean(kicked)) : null,
    meanStartSeconds:starts.length ? round(mean(starts.map(i => ticks[i]))/TICK_HZ) : null,
    delayed:starts.filter(Boolean).length, expiry:rows.length - starts.length,
    histogram:ticks.map((_,j) => take.filter(k => k === j).length),
  }
}

// Average within a matched opening before taking the standard error.
// With no observed disagreements there is no empirical variability to estimate.
function paired(rows:Row[], a:number[], b:number[], copies:number) {
  const diffs = rows.map((r,i) => Number(result(r,a[i]).received)-Number(result(r,b[i]).received))
  const d = []
  for (let i = 0; i < rows.length; i += copies) d.push(mean(diffs.slice(i,i+copies)))
  const delta = mean(d)
  const se = Math.sqrt(sum(d.map(x => (x-delta)**2))/(d.length-1)/d.length)
  return { won:diffs.filter(x => x>0).length, lost:diffs.filter(x => x<0).length,
    delta:round(delta), ci95:se ? [round(delta-1.96*se), round(delta+1.96*se)] : null }
}

function groupStats(rows:Row[], actions:Record<string, number[]>, copies=1) {
  const scores = Object.fromEntries(Object.entries(actions).map(([k,t]) => [k, summarize(rows,t)]))
  const comparisons: Record<string, ReturnType<typeof paired>> = {}
  for (const [a,b] of [
    ['repeated','now'], ['repeated','snapshot'], ['repeated','direct'], ['repeated','experiment001'],
    ['repeated','wait035'], ['followup','now'], ['followup','repeated'], ['followup','opening'], ['trees','now'],
  ]) comparisons[a+'-'+b] = paired(rows, actions[a],actions[b],copies)
  return {
    n:rows.length, independent:rows.length/copies, maxWithHindsight:rows.filter(r => r.y.includes(1)).length,
    rescuable:rows.filter(r => !r.y[0] && r.y.includes(1)).length,
    needMulti:rows.filter(r => !r.y[0] && !r.y[1] && r.y.includes(1)).length,
    fixed:decisionTicks.map((_,i) => sum(rows.map(r => r.y[i]))), scores, comparisons,
  }
}

function pairedBounds(groups:Row[][], clean:boolean) {
  let opening=0, observable=0, omniscient=0, now=0, changing=0, betterDelay=0
  for (const rows of groups) {
    const paths = rows.map(r => ({ x:r.x, y:clean ? r.outcomes.map(o => Number(o.clean)) : r.y }))
    const c = ceiling(paths)
    const wins = sum(paths.map(p => p.y[0]))
    now += wins
    if (wins && wins < paths.length) changing++
    if (wins < c.opening) betterDelay++
    opening += c.opening
    observable += c.observable
    omniscient += c.omniscient
  }
  return { now, opening, observable, omniscient, openingOutcomeVaries:changing, betterDelay }
}

function analyze(name:string) {
  const rows: Row[] = load('field/' + name)
  const trees:Record<string, number[]> = load('field/' + name + '-choices')
  const actions: Record<string, number[]> = {
    now:rows.map(() => 0), wait010:rows.map(() => 1), wait020:rows.map(() => 2),
    wait035:rows.map(() => legacy), wait100:rows.map(() => slots-1),
    alwaysWait:rows.map(() => expired), validationFixed:rows.map(() => fixed),
    experiment001:rows.map(r => choose(predict(old,r.x[0])) ? legacy : 0), ...trees,
  }
  for (const [key, model] of Object.entries(models)) actions[key] = rows.map(r => decide(model, r.x))
  if (name === 'validation') {
    const snapshots = load('repeated-17/steps').snapshots
    for (const e of [0,36,40]) actions['live'+e] = snapshots[e].stops
    rows.forEach((r,i) => assert.equal(r.seed,110000+i))
  }
  for (const indices of Object.values(actions)) assert.equal(indices.length, rows.length)
  const stats = groupStats(rows,actions,name==='matched' ? trainingRuns.length : 1)
  const output = (tag:string,data:unknown) =>
    writeFileSync(dir+tag+'.json',JSON.stringify(data)+'\n')
  output('scores-'+name,stats)
  console.log(name, rows.length,'rescuable',stats.rescuable)
  for (const k of ['now','wait010','wait035','experiment001','repeated','followup','opening','trees']) {
    const {received,gained,lost,delayed,clean} = stats.scores[k]
    console.log(k, received, '+'+gained, '-'+lost, 'delayed',delayed,'clean',clean)
  }
  if (name!=='matched') return
  const groups: Row[][] = []
  for (let i=0; i<rows.length; i+=trainingRuns.length) {
    const g = rows.slice(i,i+trainingRuns.length)
    assert.deepEqual(g.map(r => r.runTicks),trainingRuns)
    for (const r of g) {
      assert.equal(r.seed,g[0].seed)
      assert.deepEqual(r.x[0],g[0].x[0])
    }
    groups.push(g)
  }
  const switching = Object.fromEntries(Object.entries(actions).map(([k,t]) =>
    [k,groups.filter((g,i) => new Set(t.slice(i*g.length,(i+1)*g.length)).size>1).length]))
  const byRun = trainingRuns.map(run => {
    const subset = (_:unknown,i:number) => rows[i].runTicks === run
    const take = Object.fromEntries(Object.entries(actions).map(([k,t]) => [k,t.filter(subset)]))
    return { runTicks:run, ...groupStats(rows.filter(subset),take) }
  })
  output('strata', { bounds:pairedBounds(groups,false), clean:pairedBounds(groups,true), switching, byRun })
}
for (const name of ['validation','primary','intermediate','long','matched']) analyze(name)
