// All final outcomes are physical replays. Repeated versions of an opening
// belong to one uncertainty cluster. Unrelated panels never share a total.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hash } from 'node:crypto'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { observe, type World } from '../../../../src/possession.ts'
import { defenseFor, trainingRuns } from '../../../../src/stopping.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { rng } from '../../../../src/random.ts'
import { publish } from '../../../../simulation-engine/batch.ts'
import { compare } from '../../stopping/paired.ts'
import { decide, type Policy } from '../competition/policy.ts'
import { arms, attempt, type Arm, type Result } from './trial.ts'
import { cue, menu } from './commands.ts'

function frozen(name:string, digest:string) {
  const bytes = readFileSync(new URL('../competition/'+name+'.json',import.meta.url))
  assert.equal(hash('sha256',bytes),digest)
  return JSON.parse(bytes.toString())
}
const rivals = frozen('checkpoints','9f10c25b3da00f1510d9adc2884bb76fc8fa43c301bd60925202524a46ed0a40')
const reward = frozen('ablation-defenders','5dc8cd3d8f8b5d344a10c670ffbb16ffc6a1e181b6c368b3df8c117e91fcaf88')
type Panel = { first:number, n:number, runs?:(seed:number, w:World) => readonly number[], long?:boolean, lag?:number }
const defender = (policy:Policy) => (_:number,w:World) => [decide(policy,observe(w,w.players[2],false))]
const panels:Record<string,Panel> = {
  primary:{first:3530000,n:8000},
  matched:{first:3540000,n:1000,runs:() => trainingRuns},
  odd:{first:3550000,n:4000,runs:s => [1 + 2*Math.floor(8*rng(s ^ 0xbf486821)())]},
  long:{first:3560000,n:2000,long:true},
  lag100:{first:3570000,n:2000}, lag150:{first:3570000,n:2000,lag:3}, lag250:{first:3570000,n:2000,lag:5},
  fixed:{first:3580000,n:2000,runs:defender(rivals.fixed.defender)},
  history:{first:3580000,n:2000,runs:defender(rivals.history.defender)},
  signed:{first:3580000,n:2000,runs:defender(reward.signed)},
}

type Row = Record<Arm,Result> & {seed:number,run:number}
const count = <T>(xs:T[], test:(x:T)=>boolean) => xs.filter(test).length
const mean = (xs:number[]) => xs.length ? +(xs.reduce((a,b) => a+b,0)/xs.length).toFixed(6) : null
const hist = (xs:number[]) => menu.map(a => count(xs,x => x===a))
const scoreFields = ['received','clean','direct','intercepted','loose','retained'] as const
type Measure = typeof scoreFields[number]

function contactsDiffer(a:Result,b:Result) {
  const u=a.kick,v=b.kick
  if (!u || !v) return u !== v
  return u.player !== v.player || u.action !== v.action ||
    Math.abs(u.time-v.time) + Math.abs(u.after-v.after) + Math.hypot(u.foot.x-v.foot.x,u.foot.y-v.foot.y) > 1e-9
}

function summarize(rows:Row[], copies:number, lag:number) {
  const pair = (a:Arm,b:Arm,field:Measure='received') =>
    compare(rows.map(r=>r[a][field]),rows.map(r=>r[b][field]),copies)
  const total = (arm:Arm) => {
    const a = rows.map(r => r[arm])
    const kicks = a.flatMap(r => r.kickTime === null ? [] : [r.kickTime])
    return { ...Object.fromEntries(scoreFields.map(f => [f,count(a,v=>v[f])])),
      kicks:kicks.length, kickSec:mean(kicks), touched:count(a,v=>v.deflected),
      ...(!a[0].request.length ? {} : {
        first:hist(a.map(v=>v.request[0])), last:hist(a.map(v=>v.request.at(-1)!)),
        revisions:count(a,v=>v.changes>0), multiple:count(a,v=>v.changes>1),
      }) }
  }
  const change = (a:Arm,b:Arm) => ({
    received:pair(a,b), clean:pair(a,b,'clean'), direct:pair(a,b,'direct'),
    intercepted:pair(a,b,'intercepted'), loose:pair(a,b,'loose')
  })
  const revised = rows.filter(r => r.update.changes > 0)
  const altered = revised.filter(r => contactsDiffer(r.plan,r.update))
  const wins = rows.filter(r=>r.update.received && !r.plan.received)
  const losses = rows.filter(r=>!r.update.received && r.plan.received)
  const witness = (r?:Row) => r && [r.seed,r.run]
  return {n:rows.length, independent:rows.length/copies, lagMs:1000*lag/TICK_HZ,
    totals:Object.fromEntries(arms.map(a => [a,total(a)])),
    comparisons:{updateVsPlan:change('update','plan'), constantVsNow:change('constant','now'),
      singleVsConstant:pair('single','constant'), planVsSingle:pair('plan','single'),
      planVsConstant:change('plan','constant'), updateVsForecast:change('update','forecast'),
      continuousVsUpdate:change('continuous','update'), cleanUpdateVsPlan:change('cleanUpdate','cleanPlan'),
      cleanVsReceived:change('cleanUpdate','update')},
    physical:{sawCue:count(rows,r=>r.update.looks>0), changedPlan:revised.length, changedContact:altered.length,
      meanMsLeft:mean(altered.flatMap(r => r.update.kickTime === null ? [] : [1000*(r.update.kickTime-cue/TICK_HZ)])),
      deflectedWins:count(wins,r=>r.update.deflected),directWins:count(wins,r=>r.update.direct),
      deflectedLosses:count(losses,r=>r.plan.deflected),directLosses:count(losses,r=>r.plan.direct),
      repeatedChangedContact:count(rows,r=>contactsDiffer(r.continuous,r.update))},
    examples:{win:witness(wins[0]),loss:witness(losses[0]),directWin:witness(wins.find(r=>r.update.direct)),
      deflection:witness(wins.find(r=>r.update.deflected)),late:witness(revised.find(r=>!contactsDiffer(r.update,r.plan)))},
  }
}

function evaluate({first,n,runs,long=false,lag=2}:Panel) {
  const rows:Row[] = []
  let mixed=0, divergent=0
  for (let seed=first; seed<first+n; seed++) {
    const world=passStart(seed,false,long)
    const group = (runs?.(seed,world) ?? [defenseFor(seed)]).map(run => {
      const results = Object.fromEntries(arms.map(a => [a,attempt(a,world,run,lag)])) as Record<Arm,Result>
      const {plan,update,continuous,cleanPlan,cleanUpdate} = results
      assert.equal(plan.opening,update.opening)
      assert.equal(plan.opening,continuous.opening)
      assert.equal(cleanPlan.opening,cleanUpdate.opening)
      assert.deepEqual(plan.request.slice(0,cue),update.request.slice(0,cue))
      assert.deepEqual(continuous.request.slice(0,cue+1),update.request.slice(0,cue+1))
      if (!update.changes) assert.equal(contactsDiffer(plan,update),false)
      if (!contactsDiffer(plan,update)) assert.equal(plan.received,update.received)
      return {seed,run,...results}
    })
    if (group.length>1) {
      assert.equal(new Set(group.map(r=>r.plan.opening)).size,1)
      divergent += +(new Set(group.map(r=>r.update.last)).size>1)
      mixed += +(group.some(r=>r.update.received && !r.plan.received) &&
        group.some(r=>!r.update.received && r.plan.received))
    }
    rows.push(...group)
  }
  const copies = rows.length/n
  const byRun = copies > 1 ? trainingRuns.map(run => {
    const group=rows.filter(r=>r.run===run)
    const {totals,comparisons,physical}=summarize(group,1,lag)
    return {run, plan:totals.plan, update:totals.update, vsPlan:comparisons.updateVsPlan, physical}
  }) : undefined
  return {first,...summarize(rows,copies,lag),...(byRun ? {mixed,divergent,byRun} : {})}
}

const smoke = process.argv.includes('--smoke')
const groups:Record<string,unknown> = {}
for (const [name,panel] of Object.entries(panels)) {
  const start = performance.now()
  const report = evaluate(smoke ? {...panel,first:3500300,n:10} : panel)
  groups[name] = report
  console.log(name,report.n,report.comparisons.updateVsPlan.received,
    'seconds',((performance.now()-start)/1000).toFixed(2),'peak KiB',process.resourceUsage().maxRSS)
}
if (!smoke) publish('artifacts/experiment-003/confirmation.json',JSON.stringify(groups)+'\n')
