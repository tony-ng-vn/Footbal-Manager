import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reference } from '../../src/eleven/match.ts'
import { playbackRows } from '../../src/eleven/playback.ts'
import { Archive, record } from '../../src/eleven/recording.ts'
import { recording, sight } from '../../src/eleven-view/film/archive.mjs'
import {
  drawing,
  lossEvidence,
  offline,
  pressure,
  routeEvidence,
  runEvidence,
} from '../../src/eleven-view/film/staff.mjs'
import { findScenes, outcome, similar } from '../../src/eleven-view/film/scenes.mjs'
import { validateAction } from '../../src/eleven-view/film/actions.mjs'
import { probes, run, trial } from '../../src/eleven-view/film/motion.mjs'

function passage(seed) {
  const archive = new Archive(),
    config = reference(seed)
  for (const packet of record(config, playbackRows(config, 250))) {
    archive.append(packet)
    if (archive.end >= 599) break
  }
  return recording(config, archive, 599)
}

test('one runner, two defenders and the passer have different evidence', () => {
  const data = passage(83167)
  const run = runEvidence(data, 280, 'home-8', 'home-6')
  assert.equal(run.jump, 269)
  assert.equal(run.seenTouch, false)
  assert.deepEqual(run.steps, [
    [272, 'receive'],
    [276, 'chase'],
  ])
  assert.equal(run.transition, 280)
  const why = pressure(data, 336, 'home-8', 'away-10')
  assert.equal(why.jump, 303)
  assert.equal(why.other, 'away-10')
  assert.match(lossEvidence(data, 336, 'home-8', 'Why did he lose the ball?', 250).headline, /No recorded touch/)
  assert.equal(lossEvidence(data, 336, 'home-8', 'Why did we lose it?', 250), null)
  const line = routeEvidence(data, 336, 'home-8', 'away-10', 'home-6')
  assert.equal(line.jump, 330)
  assert.equal(line.blocker, 'away-11')
  assert(line.gap < 0.06 && line.now > 1)
  const seen = sight(data, 336, 'home-6', 'home-8')
  assert.deepEqual([seen.anchor, seen.age, seen.observed], [336, 0.75, 321])
  assert.equal(sight(data, 336, 'home-8', 'home-6').kind, 'now')
  for (const [t, expected] of [
    [332, -1],
    [336, 1],
  ]) {
    const f = data.archive.frame(t)
    const before = structuredClone(f)
    const ghost = drawing(f, 'home-8', 3)
    assert.equal(Math.sign(ghost.clearance), expected)
    assert.deepEqual(f, before)
    assert.deepEqual(data.archive.frame(t), before)
  }
  const choices = findScenes(data),
    from = choices.find((s) => s.focus === 348)
  const other = similar(choices, from)
  assert.equal(other.focus, 242)
  assert.notEqual(outcome(other), outcome(from))
  assert(other.end < from.start)
  assert.equal(similar([from], from), null)
  assert.equal(findScenes({ ...data, end: 220 }).length, 0)
})

test('a second recording resolves other players, missing observations and negative matches', () => {
  const data = passage(20261220)
  const q = pressure(data, 230, 'home-4', 'away-11')
  assert.equal(q.jump, 178)
  assert.equal(q.other, 'away-11')
  assert.equal(sight(data, 231, 'home-2', 'home-1').observed, 221)
  const missing = sight(data, 8, 'home-9', 'home-11')
  assert.equal(missing.kind, 'age-only')
  assert.equal(missing.observed, null)
  assert.throws(() => sight(data, data.end + 1, 'home-2', 'home-1'))
  assert.throws(() => sight(data, 231, 'home-2', 'home-2'))
  const choices = findScenes(data)
  const from = choices.find((s) => s.focus === 243)
  assert.equal(similar(choices, from).focus, 301)
  assert.equal(
    similar(
      choices,
      choices.find((s) => s.focus === 115),
    ),
    null,
  )
})

test('manual overrides invalidate both local and late model requests', () => {
  const initial = {
    clip: 'match-a',
    revision: 7,
    tick: 20,
    end: 80,
    roster: ['home-2', 'away-9'],
    selected: 'home-2',
    target: 'away-9',
  }
  const request = offline('Can you track Liverpool 9 instead?')
  assert.deepEqual(validateAction(request, initial, initial), { action: 'follow', player: 'away-9', amount: 0 })
  const width = offline('What if he played 2.5 metres wider?')
  assert.equal(validateAction(width, initial, initial).amount, 2.5)
  for (const change of [
    { clip: 'match-b' },
    { revision: 8 },
    { tick: 21 },
    { end: 79 },
    { selected: 'away-9' },
    { target: 'home-2' },
    { roster: ['home-2'] },
  ])
    assert.equal(validateAction(request, initial, { ...initial, ...change }), null)
  for (const bad of [
    { action: 'change' },
    { player: 'away-11' },
    { amount: Infinity },
    { amount: -1 },
    { amount: 11 },
    { point: [0, 0] },
  ])
    assert.equal(validateAction({ ...width, ...bad }, initial, initial), null)
})

test('the two orders hide identity until complete plays and a vote, including a tie', () => {
  const a = trial(true)
  for (const order of [a, a.reverse()]) {
    order.play('A')
    order.finish(run.end - 1)
    order.play('B')
    order.finish(run.end)
    order.vote('tie')
    order.reveal()
    assert.equal(order.revealText, '')
    order.play('A')
    order.finish(run.end)
    order.vote('tie')
    order.reveal()
    assert.match(order.revealText, /tie/)
    assert.equal(order.updated, order === a)
  }
  assert(probes.some(([t]) => !Number.isInteger(t)))
})
