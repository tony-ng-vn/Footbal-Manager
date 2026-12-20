// One world per seed, each contender with fresh state. No practice files needed.
import { mkdirSync } from 'node:fs'
import { publish } from '../../../simulation-engine/batch.ts'
import { passStart } from '../../../src/pass-scenarios.ts'
import { defenseFor } from '../../../src/stopping.ts'
import { attempt } from '../experiment-003/adaptation/trial.ts'
import { inspect } from '../experiment-003/audit/audit.ts'
import { compare } from '../stopping/paired.ts'
import { attemptPower } from './attempt.ts'

const first = 290000, n = 2000
const arms = ['now','forecast','power','single','update','cleanUpdate'] as const
const trials = Array.from({length:n},(_,i)=>{
  const world = passStart(first+i), run = defenseFor(first+i)
  return arms.map(arm=>{
    const o = arm==='power' ? inspect(attemptPower(world,run).trace) : attempt(arm,world,run)
    return {received:o.received,clean:o.clean,direct:o.gap!==null && o.gap>=.32,
      deflected:o.received && !o.clean,defender:o.intercepted,retained:o.retained,loose:o.loose}
  })
})
const keys = Object.keys(trials[0][0]) as (keyof typeof trials[number][number])[]
const summaries = Object.fromEntries(arms.map((arm,i)=>{
  const totals = Object.fromEntries(keys.map(k=>[k,trials.filter(row=>row[i][k]).length]))
  const vsPower = Object.fromEntries(keys.slice(0,3).map(k=>[k,compare(
    trials.map(row=>row[i][k]),trials.map(row=>row[arms.indexOf('power')][k]),1)]))
  console.log(arm,totals.received,totals.clean,totals.direct,totals.defender)
  return [arm,{...totals,vsPower}]
}))
mkdirSync('artifacts/power',{recursive:true})
publish('artifacts/power/comparison.json', JSON.stringify({first,n,summaries},null,2)+'\n')
