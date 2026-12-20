import assert from 'node:assert/strict'
import test from 'node:test'
import type { Runner, Team } from '../src/small-match/model.ts'
import { createOffside } from '../src/small-match/rules/offside.ts'

function runner(team: Team, number: number, x: number): Runner {
  return { team, number, id: `${team}-${number}`, keeper: number === 1, x, y: 0, vx: 0, vy: 0, facing: 0 }
}

function match(...players: Runner[]) {
  const { touch, reset } = createOffside()
  function play(player: Runner, options: Partial<Parameters<typeof touch>[0]> = {}) {
    return touch({ players, player, ball: player, direction: player.team ? -1 : 1, deliberate: true, ...options })
  }
  return { play, reset }
}

test('both teams can attack either way and a runner can return to their own half before the offence', () => {
  for (const team of [0, 1] as const) for (const direction of [1, -1] as const) {
    const other = team ? 0 : 1
    const passer = runner(team, 8, 4 * direction), forward = runner(team, 9, 11 * direction)
    const last = runner(other, 5, 14 * direction), back = runner(other, 4, 10 * direction)
    const keeper = runner(other, 1, 7 * direction), winger = runner(team, 7, 12 * direction)
    const { play } = match(last, passer, winger, keeper, forward, back)
    assert.equal(play(passer, { direction }), false)
    forward.x = -direction
    back.x = 12 * direction
    assert.equal(play({ ...forward }, { direction, deliberate: false }), true)
    assert.equal(play(forward, { direction }), false)
  }
})

test('the runner must be strictly past halfway, the ball and the second-last opponent at the touch', () => {
  for (const [x, ball, opponents, offside] of [
    [0, -2, [-3, 4], false], [.01, -2, [-3, 4], true],
    [9, 9, [7, 14], false], [9.01, 9, [7, 14], true],
    [10, 4, [10, 14], false], [10.01, 4, [10, 14], true],
    [10, 4, [10, 10, 6], false], [10, 4, [14], true],
  ] as const) {
    const passer = runner(0, 8, ball - .4), forward = runner(0, 9, x)
    const { play } = match(passer, forward, ...opponents.map((depth, i) => runner(1, i + 1, depth)))
    assert.equal(play(passer, { ball: { x: ball, y: 0 } }), false)
    forward.x = 15
    assert.equal(play(forward), offside, JSON.stringify({ x, ball, opponents }))
  }
})

test('an onside teammate touching the ball replaces the earlier positions even on a glancing touch', () => {
  const passer = runner(0, 8, 3), winger = runner(0, 7, 6), forward = runner(0, 9, 11)
  const { play } = match(passer, winger, forward, runner(1, 1, 14), runner(1, 5, 8))
  assert.equal(play(passer), false)
  forward.x = 7
  assert.equal(play(winger, { deliberate: false }), false)
  assert.equal(play(forward), false)
  winger.x = 12
  assert.equal(play(forward, { deliberate: false }), false)
  assert.equal(play(winger), true)
})

test('deliberate opponent play clears an earlier position, but deflections and saves preserve it', () => {
  const passer = runner(0, 8, 3), back = runner(1, 4, 9)
  for (const [x, deliberate, save, offside] of [
    [11, true, false, false], [11, false, false, true], [11, true, true, true], [8, true, true, false],
  ] as const) {
    const forward = runner(0, 9, x)
    const { play } = match(passer, forward, back, runner(1, 1, 14))
    assert.equal(play(passer), false)
    forward.x = 12
    assert.equal(play(back, { deliberate, save }), false)
    assert.equal(play(forward), offside)
  }
})

test('a deflection can put the other side offside too and an offence clears both sides', () => {
  const passer = runner(0, 8, 3), forward = runner(0, 9, 11)
  const back = runner(1, 4, 9), outlet = runner(1, 7, -10)
  const { play } = match(passer, forward, runner(0, 1, -14), back, outlet, runner(1, 1, 14))
  assert.equal(play(passer), false)
  assert.equal(play(back, { deliberate: false }), false)
  assert.equal(play(outlet), true)
  assert.equal(play(forward), false)
})

test('goal kicks, throws and corners are exempt until another teammate touches the ball', () => {
  for (const [restart, x] of [
    ['goal-kick', -13], ['throw-in', 7], ['kick-in', 7], ['corner', 15.2], ['corner-kick', 15.2],
  ] as const) {
    const taker = runner(0, 8, x), receiver = runner(0, 9, 15.5), winger = runner(0, 7, 13)
    const back = runner(1, 4, 8)
    const { play } = match(taker, receiver, winger, back, runner(1, 1, 15.8))
    assert.equal(play(taker, { restart }), false)
    if (restart === 'throw-in') assert.equal(play(back, { deliberate: false }), false)
    receiver.x = 11
    assert.equal(play(receiver), false, restart)
    assert.equal(play(winger), true, restart)
  }
})

test('a free kick starts fresh and can put a teammate offside', () => {
  const taker = runner(0, 8, 4), forward = runner(0, 9, 11)
  const { play } = match(taker, forward, runner(1, 4, 8), runner(1, 1, 14))
  assert.equal(play(taker), false)
  taker.x = 13
  assert.equal(play(forward, { restart: 'free-kick' }), false)
  assert.equal(play(taker), true)
})

test('state belongs to one match, reset clears it and a player cannot put themselves offside', () => {
  const passer = runner(0, 8, 11), forward = runner(0, 9, 13)
  const players = [passer, forward, runner(1, 4, 8), runner(1, 1, 14)]
  const a = match(...players), b = match(...players)
  assert.equal(a.play(passer, { ball: { x: 10.7, y: 0 } }), false)
  assert.equal(a.play(passer), false)
  assert.equal(b.play(forward), false)
  assert.equal(a.play(forward), true)
  assert.equal(a.play(passer), false)
  a.reset()
  assert.equal(a.play(forward), false)
})
