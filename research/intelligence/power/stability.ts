// Reuse the other study's small position shifts. No fitting or selection.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { publish } from '../../../simulation-engine/batch.ts'
import { passOptions } from '../../../src/pass-scenarios.ts'
import { finishPossession } from '../../../src/possession.ts'
import { defenseFor } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { opening, positions, splits } from '../experiment-003/robustness/replay.ts'
import { attemptPower } from './attempt.ts'

const [first,n] = splits.fresh
const roster = Array.from({length:n}, (_,i)=>positions.map(position=>{
  const seed = first+i, run = defenseFor(seed)
  const world = opening(seed,position)
  const {end,tick,reader} = attemptPower(world,run)
  const chosen = outcome(end)
  const normal = outcome(finishPossession(world,passOptions(tick,run)))
  assert.equal(chosen.kickTime,normal.kickTime)
  return {tick,speed:reader.swing,normal:normal.received,chosen:chosen.received,
    saved:chosen.received && !normal.received, lost:!chosen.received && normal.received}
}))
const totals = Object.fromEntries(positions.map((name,i)=>{
  const count = (key:'normal'|'chosen'|'saved'|'lost')=>roster.filter(r=>r[i][key]).length
  return [name,{normal:count('normal'),chosen:count('chosen'),saved:count('saved'),lost:count('lost')}]
}))
const originalWins = roster.filter(row=>row[0].saved)
function both(left:number,right:number) {
  const count = (key:'chosen'|'saved')=>originalWins.filter(row=>row[left][key] && row[right][key]).length
  return {stillReceived:count('chosen'), stillSaved:count('saved'),
    sameChoice:originalWins.filter(row=>[left,right].every(i=>
      row[i].speed===row[0].speed && row[i].tick===row[0].tick)).length}
}
const report = {first,n,totals,originalWins:originalWins.length,defenderShift:both(1,2),passerShift:both(3,4)}
mkdirSync('artifacts/power',{recursive:true})
publish('artifacts/power/stability.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
