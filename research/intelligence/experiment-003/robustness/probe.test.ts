import assert from 'node:assert/strict'
import test from 'node:test'
import { passInput } from '../../../../src/pass-model.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession, type Sample } from '../../../../src/possession.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { commands, cue } from '../adaptation/commands.ts'
import { reader } from '../adaptation/policy.ts'
import { play } from '../arena.ts'
import { inspect } from '../audit/audit.ts'
import { checkpoint, opening, positions, replay, trial } from './replay.ts'
import { contrast, survival } from './probe.ts'

const seed = 3600000
const close = (a:number, b:number) => assert.ok(Math.abs(a-b) < 1e-12)

test('each shift moves only one player along the declared lane axis', () => {
  const original = passStart(seed)
  assert.deepEqual(opening(seed,'original'),original)
  assert.deepEqual(opening(seed,'mirror'),passStart(seed,true))
  for (const position of ['minus','plus','near','far'] as const) {
    const w = opening(seed,position)
    const lane = position === 'minus' || position === 'plus'
    const i = lane ? 2 : 0
    const p = w.players[i], q = original.players[i]
    close(Math.hypot(p.x-q.x,p.y-q.y), lane ? .10 : .05)
    const d = passInput(w).map((v,j) => v - passInput(original)[j])
    close(d[3]*8, lane ? (position === 'plus' ? .10 : -.10) : 0)
    close(d[1]*3, lane ? 0 : (position === 'near' ? -.05 : .05))
    Object.assign(p,{x:q.x,y:q.y})
    assert.deepEqual(w,original)
  }
})

test('stock is passive and every changed view gets fresh online decisions', () => {
  const pairs = new Set<number>()
  for (let i=0; i<5; i++) for (const position of [...positions,'mirror'] as const) {
    const w = opening(seed+i,position), run = trainingRuns[i]
    const options = passOptions(0,run)
    const stock:Sample[] = [], plan:Sample[] = [], update:Sample[] = []
    replay(w,run,'immediate',stock)
    assert.deepEqual(stock,recordPossession(w,options))
    const a = replay(w,run,'plan',plan), b = replay(w,run,'update',update)
    assert.deepEqual(plan.slice(0,cue+2),update.slice(0,cue+2))
    assert.equal(a.opening,b.opening)
    const fresh = reader(checkpoint.received,checkpoint.evidence,'update')
    const expected:Sample[] = []
    play(w,options,commands(fresh.read),expected)
    assert.deepEqual(update,expected)
    assert.equal(b.last,fresh.state.last)
    assert.equal(b.gap,inspect(expected).gap)
    pairs.add(a.opening)
  }
  assert.ok(pairs.size > 1)
})

test('a frozen turn and its reflection keep the same command relative to the defender', () => {
  for (const p of ['original','mirror'] as const) {
    const w = opening(seed,p), trace:Sample[] = [], expected:Sample[] = []
    const result = replay(w,8,'constant',trace)
    play(w,passOptions(0,8),commands(() => 2),expected)
    assert.equal(result.last,12)
    assert.deepEqual(trace,expected)
  }
  assert.ok(trial(seed,8).checks.every(c => !Object.values(c).some(Boolean)))
})

test('defender contact followed by collection at rest is still an official reception', () => {
  const r = trial(3600004,8)
  const o = r.original.update
  assert.ok(o.received && !o.clean && o.defenderNext && o.stopped)
  assert.ok(r.plus.plan.received && !r.plus.plan.defenderNext && !r.plus.plan.stopped)
  assert.equal(survival([r],'update','plan',['minus','plus']).fixedReversal,1)
})

test('uncertainty uses openings and a tie is not a surviving win', () => {
  const a = trial(seed,0), b = trial(seed+1,0)
  for (const p of positions) {
    a[p].update.received = b[p].plan.received = true
    a[p].plan.received = b[p].update.received = false
  }
  const rows = [a,b].flatMap(r => trainingRuns.map(run => ({ ...r,run })))
  const {received} = contrast(rows,5,'original','update','plan')
  assert.deepEqual([received.wins,received.losses,received.ci95],[5,5,[-1.96,1.96]])
  const count = () => survival([a,b],'update','plan',['minus','plus'])
  assert.equal(count().bothWin,1)
  a.plus.plan.received = true
  assert.equal(count().bothWin,0)
  assert.equal(count().bothReceive,1)
  assert.equal(count().anyLoss,0)
  a.plus.update.received = false
  assert.equal(count().anyLoss,1)
  assert.equal(count().bothReceive,0)
})
