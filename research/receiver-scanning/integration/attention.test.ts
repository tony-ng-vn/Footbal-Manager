import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief } from '../../../src/small-match/model.ts'
import { play } from '../../../src/small-match/index.ts'
import { timeline } from '../../../src/match-view/timeline.ts'
import { match, watchTeam } from './match.ts'
import { makeBrain, playerMemory } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { evidence } from '../anticipation/policy.ts'
import { memory, project, receiver } from './attention.ts'

const self = { id: 'me', number: 7, team: 0 as const, keeper: false, x: 0, y: 0, vx: 0, vy: 0, facing: 0 }
const ball = { x: 9, y: 0, vx: 0, vy: 0, age: 0 }
const view: Belief = { self, tick: 0, justTouched: false, ball, gaze: 0, others: [
  { ...self, id: 'close', x: 1, age: 0 }, { ...self, id: 'passer', x: 10, age: .1 },
  { ...self, id: 'opponent', team: 1, x: 7, age: 0 }, { ...self, id: 'pressure', team: 1, y: -2, age: .2 },
] }

test('only local estimates enter the frozen model and missing tracks remain unknown', () => {
  const features = evidence()
  const projected = project(view)
  assert.equal(projected.passer?.x, 10)
  assert.equal(projected.defender?.y, -2)
  assert.ok(projected.defender!.uncertainty > projected.ball!.uncertainty)
  const blind = project({ ...view, others: [], ball: undefined })
  assert.equal(blind.passer, undefined)
  assert.equal(blind.ball, undefined)
  assert.equal(blind.defender, undefined)
  assert.ok(features(blind).flat().every(Number.isFinite))
  const unseen = { ...view, others: [{ ...view.others[1] }, { ...view.others[3] }] }
  assert.deepEqual(features(projected), features(project(unseen)))
})

test('a copied learned controller preserves the decision hold, shoulder memory and sensor', () => {
  const source = { policy: memory(), mind: playerMemory() }
  function restore(state: typeof source, first: number, last: number, runUp = 2) {
    const observations: Belief[] = []
    const policy = receiver('learned', state.policy)
    const think = makeBrain(support, { attention: policy, observe: b => observations.push(b) })(state.mind)
    const intents = []
    for (let tick = first; tick < last; tick++) {
      intents.push(think({ ...view, tick, ball, self, others: [{ ...self, id: 'passer', x: ball.x + runUp }] }))
    }
    return { observations, intents, state }
  }
  // A one-metre run-up produced no shoulder turn. Keep that case alongside
  // a longer approach where copying the direction history changes the test.
  const short = { policy: memory(), mind: playerMemory() }
  restore(short, 0, 6, 1)
  assert.equal(short.policy.left + short.policy.right, 0)
  restore(source, 0, 6)
  assert.ok(source.policy.next > 6)
  assert.ok(source.policy.left + source.policy.right > 0)
  const copy = structuredClone(source)
  const end = 2 * TICK_HZ
  assert.deepEqual(restore(copy, 6, end), restore(source, 6, end))
})

test('the real 3v3 player starts from the ordinary match and only the assigned side gets independent gaze', () => {
  const seed = 42
  const base = match(seed, 0, 'body')
  assert.deepEqual(base, play(seed))
  const changed = new Set<string>()
  const game = match(seed, 1, 'learned', false, b => {
    assert.equal(b.gaze === undefined, b.self.team === 0)
    if (b.gaze !== undefined && Math.abs(b.gaze - b.self.facing) > 1) changed.add(b.self.id)
  })
  assert.deepEqual(game.frames[0], base.frames[0])
  assert.equal(changed.size, 3)
  assert.ok(game.frames.some((f, i) => f.ball.x !== base.frames[i].ball.x))
})

test('the match timeline can inspect the same learned decisions without affecting play', () => {
  const seed = 42
  const game = watchTeam(seed, 1, 'learned')
  const bare = { ...game, frames: game.frames.map(({ beliefs, ...f }) => f) }
  assert.deepEqual(bare, match(seed, 1, 'learned'))
  const viewer = timeline(game)
  const glance = game.frames.find(f => f.beliefs.some(b =>
    b.gaze !== undefined && Math.abs(b.gaze - b.self.facing) > 1))
  assert.ok(glance)
  viewer.seek(glance.tick)
  const shown = viewer.replay.frames[viewer.clock.tick]
  assert.deepEqual(shown.players, viewer.pose().players)
  assert.equal(shown.beliefs.length, shown.players.length)
  for (const player of shown.players) {
    const memory = shown.beliefs.find(b => b.self.id === player.id)
    assert.ok(memory)
    assert.equal(memory.tick, shown.tick)
    assert.equal(memory.gaze === undefined, player.team === 0)
  }
})
