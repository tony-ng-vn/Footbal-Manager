import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { reference } from '../src/eleven/match.ts'
import { learnedOptions, withLearned } from '../src/learned/eleven.ts'
import { acos, atan2, cos, sin, tanh } from '../src/learned/math.ts'
import { genes } from '../src/learned/modules/team-dna.ts'
import { check } from '../src/learned/types.ts'
import { gamePath, hashes, researchPath } from '../research/rl/evals/parity/paths.ts'
import { finisherPath } from '../research/rl/evals/parity/finisher.ts'
import { format, presetNames, presetPath, readPreset, sources, make } from '../research/rl/evals/parity/presets.ts'

// Fresh openings from game-runtime's eval sub-block. The fuller check is research/rl/evals/parity/parity.ts.
const seed = 1_160_000_101

test('without a learned team the 11v11 fixture and match options are untouched', () => {
  const plain = reference(seed)
  assert.equal(withLearned(plain, [undefined, undefined]), plain)
  assert.deepEqual(learnedOptions(undefined), {})
  // A plan-only team changes the fixture's numbers and needs no brain wrapper.
  const evolved = withLearned(plain, [readPreset('11v11', 'evolved-plan'), undefined])
  assert.deepEqual(learnedOptions(evolved.learned), {})
  assert.equal(evolved.teams[0].plan.press, .9214)
  assert.deepEqual(evolved.teams[1], plain.teams[1])
  assert.throws(() => check({ name: 'x', label: 'X', planValues: { pace: 1 } }, '11v11'), /pace/)
  assert.throws(() => check({ name: 'x', label: 'X', plan: 'possession' }, '3v3'), /no meaning/)
})

test('every committed preset is its frozen research source', () => {
  for (const fmt of ['11v11', '3v3'] as const) for (const s of sources[fmt]) {
    if (!presetNames(fmt).includes(s.name)) continue
    assert.equal(readFileSync(presetPath(fmt, s.name), 'utf8'), format(make(fmt, s)), `${fmt} ${s.name}`)
  }
  const research = JSON.parse(readFileSync('research/rl/experiments/08-selfplay-league/genes.json', 'utf8')).genes
  assert.deepEqual(genes, research.map(({ name, default: value, lo, hi }: typeof genes[number]) => ({ name, default: value, lo, hi })))
})

// Chrome rounds these differently from Node. The portable ones give Node's bits everywhere.
test('the portable math returns the bits of Node\'s own', () => {
  for (let i = -4000; i <= 4000; i++) {
    const x = i * 0.00731 + 1e-9 * i * i, y = 7.3 - i * 0.0041
    for (const [name, mine, native] of [['tanh', tanh(x), Math.tanh(x)], ['sin', sin(x), Math.sin(x)],
      ['cos', cos(x), Math.cos(x)], ['atan2', atan2(y, x), Math.atan2(y, x)], ['acos', acos(i / 4000), Math.acos(i / 4000)]] as const)
      assert.ok(Object.is(mine, native), `${name} ${x}`)
  }
})

// One short game per preset: the game's own path against the research harness.
for (const fmt of ['11v11', '3v3'] as const) {
  for (const name of presetNames(fmt)) {
    test(`${fmt} ${name} plays in the game exactly as in research`, async () => {
      const teams = fmt === '11v11' ? [readPreset(fmt, name), undefined] as const : [undefined, readPreset(fmt, name)] as const
      const seconds = fmt === '11v11' ? 30 : 60
      const finisher = teams.some(d => d?.modules?.some(m => m.use === 'finisher'))
      const game = hashes(await gamePath(fmt, [...teams], seed, seconds))
      const research = hashes(await (finisher ? finisherPath : researchPath)(fmt, [...teams], seed, seconds))
      assert.deepEqual(game, research)
    })
  }
}
