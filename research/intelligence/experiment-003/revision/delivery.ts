// Exposed primary starts. Re-score completed receptions by elapsed time.
// Do not abort a possession or supply these times to any controller.
import assert from 'node:assert/strict'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { defenseFor } from '../../../../src/stopping.ts'
import type { Sample } from '../../../../src/possession.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { attempt, type Arm } from '../adaptation/trial.ts'
import { compare } from '../../stopping/paired.ts'
import { readFileSync } from 'node:fs'

const saved = JSON.parse(readFileSync(new URL('../adaptation/confirmation.json',import.meta.url),'utf8')).primary
const actors:Arm[] = ['now','forecast','constant','single','plan','update','continuous','cleanUpdate']
const times = [2,3,4,Infinity]
const results = Object.fromEntries(actors.map(arm => {
  let switches=0, switchedTwice=0
  const durations:number[] = []
  for (let seed = saved.first; seed < saved.first + saved.n; seed++) {
    const trace:Sample[] = []
    const result = attempt(arm,passStart(seed),defenseFor(seed),2,trace)
    const changes = result.request.filter((v,i,all) => i && v!==all[i-1]).length
    switches += +(changes>0)
    switchedTwice += +(changes>1)
    durations.push(result.received ? trace.at(-1)!.frame.tick/TICK_HZ - result.kickTime! : Infinity)
  }
  const totals = times.map(t => durations.filter(d=>Number.isFinite(d) && d<=t).length)
  assert.equal(totals.at(-1),saved.totals[arm].received)
  return [arm,{totals,switches,switchedTwice,durations}]
}))
const at = (a:Arm,t:number) => results[a].durations.map(d=>Number.isFinite(d) && d<=t)
const vsPlan = times.map(t=>compare(at('update',t),at('plan',t),1))
const summary = Object.fromEntries(actors.map(a => {
  const {totals,switches,switchedTwice} = results[a]
  return [a,{totals,switches,switchedTwice}]
}))
console.log(JSON.stringify({deadlines:['2 s','3 s','4 s','all'],summary,vsPlan},null,2))
