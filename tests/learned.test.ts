import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { reference } from '../src/eleven/match.ts'
import { learnedOptions, withLearned } from '../src/learned/eleven.ts'
import { acos, atan2, cos, sin, tanh } from '../src/learned/math.ts'
import { genes } from '../src/learned/modules/team-dna.ts'
import { check, type Descriptor, type Format, type Teams } from '../src/learned/types.ts'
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
// 11v11 games are slower, so the frozen sources play there once as a single
// stack below; a preset added under src/learned/presets/11v11 (such as an
// eval's `best`) gets its own game. research/rl/evals/parity/parity.ts plays every preset on 8 seeds.
const parity = (fmt: Format, teams: Teams, seconds: number) => async () => {
  const finisher = teams.some(d => d?.modules?.some(m => m.use === 'finisher'))
  const game = hashes(await gamePath(fmt, teams, seed, seconds))
  assert.deepEqual(game, hashes(await (finisher ? finisherPath : researchPath)(fmt, teams, seed, seconds)))
}
for (const fmt of ['11v11', '3v3'] as const) {
  for (const name of presetNames(fmt)) {
    if (fmt === '11v11' && sources[fmt].some(s => s.name === name)) continue
    const teams: Teams = fmt === '11v11' ? [readPreset(fmt, name), undefined] : [undefined, readPreset(fmt, name)]
    test(`${fmt} ${name} plays in the game exactly as in research`, parity(fmt, teams, fmt === '11v11' ? 30 : 60))
  }
}

// A stack wraps rather than replaces: plan, brain options, every module and the finisher in one team.
const stack = (fmt: Format, names: string[], extra: Partial<Descriptor>) => check({ name: 'stack', label: 'Stack', ...extra,
  modules: names.flatMap(n => readPreset(fmt, n)!.modules!) }, fmt)
test('a stack of every 3v3 module plays in the game exactly as research composes it', parity('3v3', [stack('3v3',
  ['league-champion', 'pass-value', 'release-timing', 'press-or-cover', 'offball', 'gaze', 'finisher-unlimited'],
  { brain: { lookAround: true } }), undefined], 60))
test('a stack of every 11v11 source plays in the game exactly as research composes it', parity('11v11', [undefined, stack('11v11',
  ['pass-value', 'release-timing', 'press-or-cover', 'offball', 'gaze', 'league-dna', 'finisher'],
  { ...readPreset('11v11', 'evolved-plan'), name: 'stack', label: 'Stack', brain: { lookAround: true, placeContact: true } })], 30))
