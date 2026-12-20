// Validation scores are recorded for every candidate. Selection never
// consults a confirmation group or reruns training on validation.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publish } from '../../../../simulation-engine/batch.ts'
import { predict, type Network } from '../../../../src/pass-model.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { play } from '../arena.ts'
import { commands, menu } from './commands.ts'
import { choosePair, estimate, reader, type Checkpoint, type Evidence, type Model, type Table } from './policy.ts'

type Item = { seed:number,x:number[],rows:{y:number[],evidence:number[]}[] }
type Candidate = { constant:number, networks:Network[], table:Table, checks:number[][][] }
const dir = 'artifacts/experiment-003/'
const load = (name:string) => JSON.parse(readFileSync(dir + name + '.json','utf8'))
const train:Item[] = load('train'), valid:Item[] = load('valid')
const data:{received:Candidate,clean:Candidate,evidence:Evidence} = load('candidates')
assert.deepEqual(valid.map(s => s.seed), Array.from({length:1000},(_,i) => 3520000+i))
const n = menu.length

function count(policy:Model | number) {
  let single=0, plan=0, update=0, clean=0, revisions=0, gained=0, lost=0
  for (const {x,rows} of valid) {
    const values = typeof policy === 'number' ? [] : estimate(policy,x)
    const initial = typeof policy === 'number' ? policy : choosePair(values)
    const fixed = typeof policy === 'number' ? null : choosePair(values,undefined,undefined,true)
    for (const {y,evidence} of rows) {
      const weights = data.evidence[0][evidence[0]]
      const revised = typeof policy === 'number' || !weights ? initial :
        choosePair(values,weights,Math.floor(initial/n))
      if (fixed !== null) single += +(y[fixed]>0)
      plan += +(y[initial]>0)
      update += +(y[revised]>0)
      clean += +(y[revised] === 2)
      revisions += +(initial !== revised)
      gained += +(y[revised]>0 && !y[initial])
      lost += +(y[initial]>0 && !y[revised])
    }
  }
  return {single:typeof policy === 'number' ? null : single, plan, update, clean, revisions, gained, lost}
}

function score(c:Candidate) {
  const seeds = c.networks.map((net,s) => {
    for (const [i,check] of c.checks[s].entries()) {
      const y = predict(net,train[i].x)
      assert.ok(y.every((p,j) => Math.abs(p-check[j]) < 1e-6), 'Export changed predictions')
    }
    return count({nets:[net]})
  })
  return {constantPair:c.constant, constant:count(c.constant), table:count({table:c.table}), seeds,
    ensemble:count({nets:c.networks})}
}

const received = score(data.received), clean = score(data.clean)
const ensemble = received.ensemble.update - received.table.update >= .005 * valid.length * trainingRuns.length
const model = (c:Candidate) => ensemble ? {nets:c.networks} : {table:c.table}
const checkpoint:Checkpoint = { received:model(data.received), clean:model(data.clean),
  constant:data.received.constant, evidence:data.evidence }

// Replay both objective variants online, checking every chosen command
// against its own physical label. No stored row reaches reader().
for (const name of ['received','clean'] as const) {
  let hits=0, direct=0, revisions=0
  for (const {seed,rows} of valid) {
    const world = passStart(seed)
    for (const [r,run] of trainingRuns.entries()) {
      const policy = reader(checkpoint[name],checkpoint.evidence,'update')
      const o = outcome(play(world,passOptions(0,run),commands(policy.read)))
      assert.equal(+o.received + +o.clean,rows[r].y[policy.state.last])
      hits += +o.received
      direct += +o.clean
      revisions += policy.state.changes
    }
  }
  const expected = (name === 'received' ? received : clean)[ensemble ? 'ensemble' : 'table']
  assert.deepEqual([hits,direct,revisions],[expected.update,expected.clean,expected.revisions])
}

const result = {openings:valid.length, cases:valid.length*trainingRuns.length,
  selected:ensemble?'ensemble':'table', stock:count(0), received, clean}
publish(dir+'checkpoint.json',JSON.stringify(checkpoint)+'\n')
publish(dir+'validation.json',JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result,null,2))
