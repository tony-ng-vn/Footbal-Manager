import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Played, PlayOptions } from './arena.ts'
import { reportSides } from './report-sides.ts'
import type { TeamSpec } from './spec.ts'

const team = { label: 'same', profile: { range: 5.5, depth: .64 } }

test('a mirror match gives two ordered views and never carries over to the next opening', async () => {
  const calls: number[] = [], views: number[][] = []
  const options = { events: true, audit: true }
  const games = await reportSides(team, structuredClone(team), [9, 1, 9], options, async (seed, side, recording) => {
    assert.equal(side, 0)
    assert.equal(recording, options)
    calls.push(seed)
    return { seed, score: [calls.length, 0] } as Played
  }, (game, side) => views.push([game.seed, side, game.score[side]]))
  assert.equal(games, 3)
  assert.deepEqual(calls, [9, 1, 9])
  assert.deepEqual(views, [[9, 0, 1], [9, 1, 0], [1, 0, 2], [1, 1, 0], [9, 0, 3], [9, 1, 0]])
})

test('different specs, identical modules and requests beyond recording play both sides', async () => {
  const module: TeamSpec = { ...team, modules: [{ hook: 'support', module: 'policy.ts' }] }
  const cases: [TeamSpec, TeamSpec, PlayOptions][] = [
    [team, { ...team, label: 'alias' }, { frames: true }],
    [team, { ...team, profile: { ...team.profile, depth: .5 } }, { frames: true }],
    [module, module, { events: true }],
    [team, team, { explore: true }],
    [team, team, { collect: [true, false] }],
  ]
  for (const [us, them, options] of cases) {
    const order: string[] = []
    const games = await reportSides(us, them, [7], options, (seed, side) => {
      order.push('play ' + side)
      return { seed } as Played
    }, (_, side) => order.push('read ' + side))
    assert.equal(games, 2)
    assert.deepEqual(order, ['play 0', 'read 0', 'play 1', 'read 1'])
  }
})
