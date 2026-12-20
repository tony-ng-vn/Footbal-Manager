import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { type Sample } from '../../../../src/possession.ts'
import { play } from '../arena.ts'
import { commands, cue } from './commands.ts'
import { choosePair, reader, type Model } from './policy.ts'

// Response 0 alone favors a change. Perfect information could also change
// the first move, which is no longer possible by the second sighting.
const values = new Array<number>(125).fill(0)
for (let r=1; r<5; r++) values[25*r+5] = 1
values[6] = .8
values[10] = 1
const model:Model = { table:{cuts:[],values:[values]} }

test('an observation can revise the second command only', () => {
  assert.equal(choosePair(values), 5)
  assert.equal(choosePair(values,[20,1,1,1,1]), 10)
  assert.equal(choosePair(values,[20,1,1,1,1],1), 6)
})

test('the new command affects motion only after the shared delay', () => {
  const samples = (mode:'plan'|'update',run:number) => {
    const trace:Sample[] = []
    const r = reader(model,[{0:[20,1,1,1,1]}],mode)
    play(passStart(3500201),passOptions(0,run),commands(r.read),trace)
    return {trace,r}
  }
  const plan = samples('plan',12), update = samples('update',12)
  assert.deepEqual(plan.trace.slice(0,cue+2),update.trace.slice(0,cue+2))
  assert.equal(plan.r.state.opening,update.r.state.opening)
  assert.equal(update.r.state.last,6)
  assert.notDeepEqual(plan.trace[cue+2].decisions,update.trace[cue+2].decisions)
  assert.equal(samples('update',16).r.state.last,6)
})
