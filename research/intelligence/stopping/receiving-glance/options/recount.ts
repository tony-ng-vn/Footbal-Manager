import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Belief, Sight, Team } from '../../../../../src/small-match/model.ts'
import { file, fixtures } from '../../release-time/fixtures.ts'
import { play } from '../match.ts'
import { chooseKick } from '../native.ts'
import { stamp } from '../pair.ts'
import type { opening } from '../replay.ts'
import { optionsFor } from '../visibility.ts'
import { probe } from './probe.ts'
import { summarize, type Contrast } from './summary.ts'
import { observer } from '../choice/observe.ts'
import { score, type Ranked } from '../choice/score.ts'
import { explain } from '../values/summary.ts'
import { summarizeWindows, type Row as WindowRow } from '../windows/summary.ts'

type Direction = 1 | -1
type Opening = ReturnType<typeof opening>
type Row = Opening['games'][number]['rows'][number]
type Snapshot = NonNullable<Row['first']>
type Pair = { row: Row, ms: number, snapshot: Snapshot, a: Belief, b: Belief, input: Sight }

const { attacks }: { attacks(team: Team, home: Direction): Direction } = await import(file('small-match/rules/boundary'))
const { readLine }: { readLine(view: Belief, direction: Direction): number | undefined }
  = await import(file('small-match/perception/line'))

// The trace stores positions and ages. The regenerated beliefs also include
// measured velocities. Use those complete records for the original chooser.
function checkView({ gaze, ball, others }: Belief, saved: Snapshot['parent']) {
  assert(ball?.age === 0)
  const compact = { gaze, ball: { x: ball.x, y: ball.y, age: ball.age },
    others: others.map(({ id, team, x, y, age }) => ({ id, team, x, y, age })) }
  assert.equal(JSON.stringify(compact), JSON.stringify(saved))
}

function recount({ seed, games }: Opening, choices: Ranked[], windows: WindowRow[]): Contrast[] {
  return fixtures(seed).flatMap(({ press, team, fixture }, i) => {
    const game = games[i], history = [], pairs: Pair[] = []
    assert(game.press === press && game.team === team)
    const choicesAtBall = observer(fixture, team, game.rows.map(({ player, tick }) => ({ player, tick })))
    for (const { sample, inputs, actual, shadows } of play(fixture, team, 60 * TICK_HZ, { shadow: true })) {
      history.push(stamp(sample, inputs, actual))
      choicesAtBall.watch(sample.frame.tick, sample.events, inputs, actual, shadows)
      for (const row of game.rows) {
        const ms = (sample.frame.tick - row.tick) * 1000 / TICK_HZ
        if (ms !== 50 && ms !== 250) continue
        const snapshot = ms === 50 ? row.first : row.later
        assert(snapshot)
        const index = actual.findIndex(d => d.view.self.id === row.player)
        const a = actual[index].view, b = shadows.get(row.player)!.view, input = inputs[index]
        assert(a.self.team === team && input.others.length === 21)
        assert.equal(JSON.stringify(a.self), JSON.stringify(snapshot.self))
        checkView(a, snapshot.parent)
        checkView(b, snapshot.glance)
        pairs.push({ row, ms, snapshot, ...structuredClone({ a, b, input }) })
      }
    }
    assert.equal(history.length, game.frames)
    assert.equal(createHash('sha256').update(JSON.stringify(history)).digest('hex'), game.digest)
    assert.equal(pairs.length, game.rows.length * 2)

    // Only now, after the entire fixture, compare observations.
    const observed = choicesAtBall.read(r => windows.push({ seed, press, team, ...r }))
    for (const choice of observed) choices.push({ seed, press, team, ...choice })
    const direction = attacks(team, fixture.homeDirection)
    const checks = {
      direction,
      eligible: optionsFor(chooseKick, fixture),
      distance: optionsFor(chooseKick, { ...fixture, offside: false }),
      line: (view: Belief) => readLine(view, direction),
    }
    return pairs.map(({ row: { player, tick }, ms, snapshot, a, b, input }) => ({
      seed, press, team, player, tick, ms, ...probe(a, b, input, snapshot.delta.candidates, checks),
    }))
  })
}

const [, , source, folder] = process.argv
const raw = readFileSync(source)
const trace = createHash('sha256').update(raw).digest('hex')
assert.equal(trace, '670142f91ec33ceb649c97caea6b7ef3d39ac8f2153b2c63ae9235b1eb0ce051', 'Expected the original pilot trace')
const openings: Opening[] = raw.toString().trimEnd().split('\n').map(line => JSON.parse(line))
const seeds = openings.map(o => o.seed)
assert.deepEqual(seeds, Array.from({ length: 8 }, (_, i) => 78700000 + i))
const choices: Ranked[] = []
const windows: WindowRow[] = []
const rows = openings.flatMap(o => {
  const result = recount(o, choices, windows)
  console.log('Verified', o.seed, result.length, 'pairs of observations')
  return result
})
const groups = summarize(rows, seeds)
const decisions = score(choices, rows, openings)
const plain = JSON.stringify(choices.map(({ tables, ...choice }) => choice)) + '\n'
assert.equal(createHash('sha256').update(plain).digest('hex'),
  '9d63504575e0464194acd5579872ec255bdb3f653223c62104f5ae4386ac0bfd', 'First choices differ')
const summary = explain(choices, seeds)
const bids = JSON.stringify(choices) + '\n'
assert.equal(createHash('sha256').update(bids).digest('hex'),
  '4218d9bdf1366846f0bb5b0f46851a304e8b01b87b3f4113f2cc0c50d085177e', 'Candidate scores differ')
assert.equal(windows.length, choices.length)
const timing = summarizeWindows(windows, seeds)
writeFileSync(join(folder, 'windows.json'), JSON.stringify(windows) + '\n', { flag: 'wx' })
writeFileSync(join(folder, 'timing.json'), JSON.stringify({ trace, timing }, null, 2) + '\n', { flag: 'wx' })
writeFileSync(join(folder, 'bids.json'), bids, { flag: 'wx' })
writeFileSync(join(folder, 'scores.json'), JSON.stringify({ trace, summary }, null, 2) + '\n', { flag: 'wx' })
writeFileSync(join(folder, 'choices.json'), plain, { flag: 'wx' })
writeFileSync(join(folder, 'decisions.json'), JSON.stringify({ trace, decisions }, null, 2) + '\n', { flag: 'wx' })
writeFileSync(join(folder, 'pairs.json'), JSON.stringify(rows) + '\n', { flag: 'wx' })
writeFileSync(join(folder, 'options.json'), JSON.stringify({ trace, groups }, null, 2) + '\n', { flag: 'wx' })
