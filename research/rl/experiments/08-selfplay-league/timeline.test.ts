import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runJob, type Job } from '../../core/jobs.ts'
import { seeds } from '../../core/seeds.ts'

test('the compact coach timeline follows replay tags through a style change', async () => {
  const request: Job = {
    env: '3v3', seed: seeds('08-selfplay-league', 'demo', 1)[0], seconds: 5,
    home: { label: 'plain' }, away: { label: 'switch', modules: [{
      hook: ['support', 'value', 'release', 'contest', 'attention'],
      module: 'research/rl/experiments/08-selfplay-league/dna.ts',
      params: { styles: [{}, {}], switchAt: 2, names: ['first', 'second'] },
    }] },
  }
  const full = await runJob({ ...request, frames: true })
  const expected: [number, string][] = []
  for (const frame of full.frames!) {
    const tags = new Set<string>()
    frame.intents.forEach(({ reason }, i) => {
      if (frame.players[i].team === 1 && reason.startsWith('[')) tags.add(reason.slice(1, reason.indexOf(']')))
    })
    const [tag] = tags
    if (tags.size === 1 && expected.at(-1)?.[1] !== tag) expected.push([frame.tick, tag])
  }
  assert.deepEqual(expected.map(([, tag]) => tag), ['first', 'second'])
  const lean = await runJob({ ...request, intentTagSide: 1 })
  assert.deepEqual(lean.intentTags, expected)
  assert.deepEqual(lean.score, full.score)
  assert.deepEqual(lean.metrics, full.metrics)
  assert.equal(full.intentTags, undefined)
  assert.equal(lean.frames, undefined)
  assert.equal(lean.events, undefined)
  assert.deepEqual((await runJob({ ...request, intentTagSide: 0 })).intentTags, [])
})
