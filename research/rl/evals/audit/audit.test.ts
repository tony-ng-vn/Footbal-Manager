// Regression checks for the bugs the audit fixed. Run from the repository root:
//   node --test research/rl/evals/audit/audit.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dependencies } from '../../core/pool.ts'
import { root } from '../../core/spec.ts'

const relative = (file: string) => dependencies(file).map(path => path.slice(root.length))

test('the result cache key covers what a module reads outside its own .ts files', () => {
  // 08 reads its gene table at import time; 03 imports the release study's features from another folder.
  assert.ok(relative('research/rl/experiments/08-selfplay-league/dna.ts').includes('research/rl/experiments/08-selfplay-league/genes.json'))
  assert.ok(relative('research/rl/experiments/03-release-timing-ppo/release.ts').includes('research/small-match/release/policy.ts'))
  // Shared sources are in the fingerprint already and are not listed again.
  assert.ok(relative('research/rl/experiments/05-offball-mappo/offball.ts').every(path => !path.startsWith('src/') && !path.startsWith('research/rl/core/')))
})
