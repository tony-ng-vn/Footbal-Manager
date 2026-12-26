import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runJob, type Job } from './jobs.ts'
import { readSpec } from './spec.ts'

for (const [experiment, seed] of [['05-offball-mappo', 548209100], ['06-learned-gaze', 648209100]] as const) {
  test(experiment + ' critic matches a full replay on both teams', async () => {
    const root = 'research/rl/experiments/' + experiment
    const policy = readSpec(root + '/specs/final.json')
    const job: Job = { env: '3v3', home: policy, away: policy, seed, seconds: 6, collect: [true, true],
      reward: root + '/reward.ts', rewardParams: { direct: .1, turnover: .2, shots: .3 } }
    const full = await runJob({ ...job, frames: true })
    const compact = await runJob(job)
    assert.ok(full.frames!.length > 1)
    assert.deepEqual(new Set(full.steps!.team), new Set([0, 1]))
    assert.ok(full.steps!.state!.length)
    assert.equal(compact.frames, undefined)
    assert.deepEqual(compact.steps, full.steps)
    assert.deepEqual(compact.metrics, full.metrics)
  })
}
