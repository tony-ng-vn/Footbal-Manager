import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent, MatchEvent, Team } from '../../../src/small-match/model.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { possessions, sides } from '../evaluation/events.ts'
import { opportunity } from './choice.ts'
import { hiddenCover } from './study.ts'
import { losses, pendingPass, score } from './window.ts'

function runner(id: string, team: Team, x: number, y: number, age = 0) {
  return { id, team, x, y, age, number: 7, keeper: false, vx: 0, vy: 0, facing: 0 }
}
const chase: Intent = { action: 'chase', target: { x: 4, y: 0 }, facing: 0, swing: 0, reason: 'Pursue.' }
const view: Belief = {
  tick: 0, justTouched: false, self: runner('me', 0, 0, 0),
  ball: { x: 5, y: 0, vx: 0, vy: 0, age: 0 }, others: [runner('rival', 1, 5, 1)]
}

test('only fresh, goal-side cover counts and the alternative is the ordinary support intent', () => {
  const check = (x: number, y: number, age = 0) =>
    opportunity({ ...view, others: [...view.others, runner('mate', 0, x, y, age)] }, chase)?.cover
  assert.deepEqual(opportunity(view, chase), { cover: 'unseen', screen: support(view) })
  assert.equal(check(-3, 1), 'covered')
  assert.equal(check(-3, 1, .05), 'unseen')
  assert.equal(check(-3, 3), 'elsewhere')
  assert.equal(check(-16, 0), 'elsewhere')
  assert.equal(check(7, 1), 'elsewhere')
  const away = { ...view, self: runner('me', 1, 9, 0), others: [runner('rival', 0, 5, 1), runner('mate', 1, 12, 1)] }
  assert.equal(opportunity(away, chase)?.cover, 'covered')
})

test('hidden teammate location and true ball velocity cannot change the choice', () => {
  function observe(x: number, vx: number) {
    let belief!: Belief
    const brain = makeBrain(support, { observe: b => { belief = b } })()
    const intent = brain({ ...view, ball: { ...view.ball!, vx }, others: [...view.others, runner('mate', 0, x, 0)] })
    return opportunity(belief, intent)
  }
  const a = observe(-4, 10)
  assert.equal(a?.cover, 'unseen')
  assert.deepEqual(observe(-10, -3), a)
})

test('the post-play check distinguishes an unseen teammate from an empty lane', () => {
  assert.equal(hiddenCover(view, [view.self, runner('rival', 1, -2, 0)]), false)
  assert.equal(hiddenCover(view, [view.self, runner('mate', 0, -2, 0)]), true)
  assert.equal(hiddenCover(view, [view.self, runner('mate', 0, -2, 4)]), false)
})

test('a missing rival, stale ball, existing support run, reception or kick plan stays with the brain', () => {
  for (const changed of [{ others: [] }, { others: [{ ...view.others[0], age: .05 }] },
    { ball: { ...view.ball!, age: .05 } }, { ball: undefined },
    { others: [...view.others, runner('near', 0, 5, .2)] }]) {
    assert.equal(opportunity({ ...view, ...changed }, chase), undefined)
  }
  for (const action of ['support', 'cover', 'pass', 'receive'] as const) {
    assert.equal(opportunity(view, { ...chase, action }), undefined)
  }
  assert.equal(opportunity(view, { ...chase, aim: chase.target }), undefined)
})

function event(kind: MatchEvent['kind'], team: Team, time: number, x = 0, player = 'a'): MatchEvent {
  return { kind, team, time, position: { x, y: 0 }, player }
}
const loss = { tick: 20, team: 0 as const, position: { x: 0, y: 0 } }

test('a turnover needs settled control in live play and a complete window on the decision clock', () => {
  const panel = losses([event('control', 0, .4), event('touch', 1, .9), event('control', 1, 1),
    event('goal', 1, 2), event('restart', 0, 2.05), event('control', 0, 3), event('control', 1, 3.01),
    event('out', 1, 3.04), event('control', 1, 49), event('control', 0, 55), event('control', 1, 55.01)])
  assert.deepEqual(panel.starts, [loss, { ...loss, tick: 1100, team: 1 }])
  assert.equal(panel.late, 1)
  assert.equal(panel.superseded, 1)
})

test('only a direct forward reception counts, and recovery ends exposure', () => {
  const pass: MatchEvent = { ...event('strike', 1, 1), action: 'pass' }
  const touch = event('touch', 1, 1.5, -3, 'b'), received = event('control', 1, 2, -4, 'b')
  const shot: MatchEvent = { ...event('strike', 1, 2.5), action: 'shoot' }
  const outcome = (...events: MatchEvent[]) => score(loss, { events, frames: [] })
  const gain = outcome(pass, touch, received, event('control', 0, 2.3), shot)
  assert(gain.forward && gain.progress && gain.exposed && gain.recovery && !gain.shot)
  assert(!outcome(pass, event('touch', 0, 1.2), touch, received).forward)
  assert(!outcome(pass, { ...touch, position: { x: 3, y: 0 } }, received).forward)
  assert(!outcome(pass, touch, { ...received, time: 3.01 }).forward)
  assert(!outcome(event('out', 0, 2), shot).exposed)
  assert(outcome(shot, event('goal', 1, 3)).goal)
  assert(outcome(event('control', 0, 6)).recovery)
  assert(!outcome(event('control', 0, 6.01)).recovery)
})

test('a 2.5 m forward pass can be in flight at the cut and controlled inside the window', () => {
  const pass: MatchEvent = { ...event('strike', 1, .99), action: 'pass' }
  const touch = event('touch', 1, 1.4, -2.5, 'b'), control = event('control', 1, 1.65, -2.5, 'b')
  const teams = sides(), audit = possessions(teams)
  const events = [event('control', 1, .975), pass, touch, control]
  for (const e of events) audit(e, false)
  assert.equal(teams[1].direct, 1)
  const branch = { events: [touch, control], frames: [] }
  const result = score(loss, branch, pendingPass(events, 2, loss.team))
  assert.equal(result.forward, true)
  assert(result.exposed && !result.shot && !result.progress)
  const deflected = [pass, event('touch', 0, .995, 0, 'defender')]
  assert(!score(loss, branch, pendingPass(deflected, 2, loss.team)).forward)
  assert.deepEqual(pendingPass(events, 4, loss.team), [])
  assert.deepEqual(pendingPass([pass, event('out', 1, .995)], 2, loss.team), [])
})

test('matched continuations can screen an uncovered chase and keep a covered one', async () => {
  const { minute } = await import('./match.ts')
  const game = minute(1850)
  const branches = game.starts.map(loss => game.at(loss))
  const open = branches.find(b => b.current.choices[0]?.cover === 'unseen')!
  const backed = branches.find(b => b.current.choices[0]?.cover === 'covered')!
  for (const b of [open, backed]) {
    const { view, plan } = b.current.choices[0]
    const intent = (fork: typeof b.current) => {
      const f = fork.replay.frames.find(frame => frame.tick === view.tick)!
      return f.intents[f.players.findIndex(p => p.id === view.self.id)]
    }
    const screen = { ...support(view), aim: undefined }
    const original = { ...plan, aim: undefined }
    assert.deepEqual(intent(b.compare('screen')), screen)
    assert.deepEqual(intent(b.compare('visible')), b === open ? screen : original)
    assert.deepEqual(intent(b.current), original)
  }
})
