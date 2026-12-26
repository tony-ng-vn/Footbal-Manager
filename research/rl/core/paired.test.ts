import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paired, type PanelGame } from './paired.ts'
import { Pool } from './pool.ts'
import type { Job } from './jobs.ts'

test('paired reports keep panels, sides and direct games separate in request order', async t => {
  const team = { label: 'same' }
  const request = { env: '3v3' as const, candidate: team, baseline: team, seeds: [9, 1], workers: 1 }
  const stats = { shots: 0, passes: 0, direct: 0, completed: 0, turnovers: 0, recoveries: 0, possession: 0, territory: 0, finalThird: 0 }
  const flag = { contactBursts: 0, repeatStrikes: 0, concentrated: [], outside: 0 }
  t.mock.method(Pool.prototype, 'run', async (jobs: Job[]) => jobs.map((_, i) => {
    const score = [i < 8 ? i % 4 === 0 ? 2 : 0 : 1, i < 16 && i % 4 === 2 ? 4 : 0]
    return { score, metrics: score.map(goals => ({ ...stats, goals })), flags: [flag, { ...flag, outside: i }], ms: 1, seconds: 60 }
  }))
  const seen: PanelGame[] = []
  const report = await paired({ ...request, opponents: [team, team], headToHead: true, fixtures: true, onPanelGame: game => seen.push(game) })
  assert.deepEqual(JSON.parse(JSON.stringify(report)).seeds, { first: 1, last: 9, count: 2, ordered: [9, 1], reservations: [] })
  assert.deepEqual(report.panels.map(p => p.diff.gd.mean), [3, 2])
  assert.equal(report.pooled?.gd.mean, 2.5)
  assert.equal(report.verdict, 'win')
  assert.equal(report.metricVerdicts.gd, report.verdict)
  assert.equal(report.metricVerdicts.passes, 'null')
  assert.deepEqual(report.panels.map(p => p.flags.baseline.outside), [7, 15])
  assert.equal(report.headToHead?.gd.mean, 0)
  assert.equal(report.headToHead?.flags.candidate.outside, 19)
  assert.equal(seen.length, 16)
  assert.deepEqual(seen[10], { panel: 1, arm: 0, seed: 9, side: 1 })
  const saved = JSON.parse(JSON.stringify(report.fixtures))
  assert.deepEqual(saved.opponents, [team, team])
  assert.equal(saved.games.length, report.games)
  assert.deepEqual(saved.games[10], { ...seen[10], score: [1, 4], flags: [flag, { ...flag, outside: 10 }] })
  assert.deepEqual(saved.games.at(-1), { panel: -1, arm: 0, seed: 1, side: 1, score: [1, 0], flags: [flag, { ...flag, outside: 19 }] })
  const one = await paired({ ...request, opponents: [team] })
  assert.equal(one.fixtures, undefined)
  assert.deepEqual(one.pooled, one.panels[0].diff)
  assert.notEqual(one.pooled?.gd, one.panels[0].diff.gd)
  const direct = await paired({ ...request, opponents: [], headToHead: true })
  assert.equal(direct.pooled, undefined)
  assert.deepEqual(direct.metricVerdicts, { gd: direct.verdict })
  assert.equal(direct.headToHead?.games, 4)
})
