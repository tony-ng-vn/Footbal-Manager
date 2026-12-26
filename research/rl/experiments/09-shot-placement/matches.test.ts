import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { summarize } from '../../core/stats.ts'

test('shot summary preserves mirror sides, seed pairing and absolute aim percentiles', t => {
  const dir = mkdtempSync(join(tmpdir(), 'aim-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'rows.jsonl')
  const team = (goals: number) => ({ goals, conceded: 0, shots: goals, onTarget: goals, shotsAgainst: 0,
    onTargetAgainst: 0, passes: 0, direct: 0, completed: 0, turnovers: 0, contactBursts: 0, repeatStrikes: 0,
    outside: 0, concentrated: 0, shotError: [], passError: [-.8, .1, .2] })
  const rows = [3, 1, 2].flatMap(seed => ['on:home', 'on:away', 'off:home'].map(arm => ({
    key: 'mirror:' + seed + ':' + arm, seed, seconds: 10, decisions: 1, ms: 0,
    teams: arm === 'off:home' ? [team(1), team(2)] : [team(seed), team(0)],
  })))
  writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n'))
  const result = JSON.parse(execFileSync(process.execPath, [join(import.meta.dirname, 'matches.ts'), 'summarize', '--rows', file], { encoding: 'utf8' }))
  const panel = result.opponents.mirror
  assert.equal(panel.off.goals, 9)
  assert.deepEqual(panel.on.passAimError, { n: 18, median: .2, p90: .8, p95: .8 })
  assert.equal(panel.on.shotAimError.median, null)
  const expected = summarize([-1, -.5, 0])
  assert.deepEqual(panel.diffPerTeamGame.goals.boot95, expected.boot95)
  assert.equal(panel.diffPerTeamGame.goalDifference.mean, expected.mean)
})
