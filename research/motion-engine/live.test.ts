import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { simulate } from './live.ts'
const poses = JSON.parse(readFileSync('artifacts/motion-engine/poses.json','utf8'))
test('one inside touch and no impulses on the controls', () => {
  const run = simulate(poses,'hit')
  assert.equal(run.events.length,1)
  const event = run.events[0]
  assert.equal(event.kind,'touch')
  assert.ok(event.incoming.x<0 && event.outgoing.x>0)
  assert.ok(Math.abs(event.surfaceGap)<.01)
  assert.ok(run.frames.every(f => f.leftGap!>0))
  for (const mode of ['miss','raised','disabled','far','absent'] as const) {
    const result = simulate(poses,mode)
    assert.deepEqual(result.events,[])
    assert.deepEqual(result.frames.map(f=>f.ball),result.frames.map(f=>f.free))
  }
})

test('an offset changes the impact while the entire body motion stays fixed', () => {
  const base = simulate(poses,'hit'), shift = simulate(poses,'shift')
  assert.deepEqual(base.frames.map(f=>f.pose),shift.frames.map(f=>f.pose))
  assert.equal(shift.events.length,1)
  assert.ok(shift.events[0].time>base.events[0].time)
  assert.ok(Math.abs(shift.events[0].surfaceGap)<.01)
  const miss = simulate(poses,'miss')
  assert.ok(miss.frames.every(f=>f.rightGap!>0 && f.leftGap!>0))
  const off = simulate(poses,'disabled')
  assert.ok(off.frames.some(f=>f.rightGap!<0))
  assert.deepEqual(base.frames.map(f=>f.free),off.frames.map(f=>f.ball))
  const raised = simulate(poses,'raised')
  assert.ok(raised.frames.every(f=>f.proposed.low>.22))
  for (const mode of [base,shift,miss,off,raised]) {
    assert.ok(mode.frames.every(f=>f.actual.swing===0 && f.leftGap!>0))
  }
})
