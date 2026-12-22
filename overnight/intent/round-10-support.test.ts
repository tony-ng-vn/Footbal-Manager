import assert from 'node:assert/strict'
import test from 'node:test'
import { squadBrain } from '../src/eleven/decisions.ts'
import { intensity } from '../src/eleven/coaching.ts'
import { regulation } from '../src/eleven/formation.ts'
import type { Direction, Restart, Runner, Team } from '../src/small-match/model.ts'

// A full-back is running wide while a rival closes on a teammate.
// Only the observations change. No control signal is supplied to the player.
function approach(sign: Direction, offside = true) {
  let seen = false
  const decide = squadBrain(0, sign, regulation, intensity, new Map(), view => {
    seen = view.others.some(p => p.number === 3)
  }, offside)()
  const runner = (team: Team, number: number, x: number, y: number): Runner => ({
    id: team + '-' + number, team, number, keeper: false,
    x: sign * x, y: sign * y, vx: 0, vy: 0, facing: 0,
  })
  return (tick: number, ally: number, rival: number, cue?: 'mark' | 'hidden' | 'line' | 'kickoff') => {
    const self = runner(0, 2, 11 + .2 * (tick - 30), 29)
    self.facing = Math.atan2(-self.y, -self.x)
    self.vx = sign * 4
    const others = [runner(0, 6, 0, -ally), runner(1, 9, 0, rival)]
    if (cue === 'mark') others.push(runner(1, 3, 13, 28))
    if (cue === 'hidden') others.push(runner(1, 3, 12, 30))
    if (cue === 'line') others.push(runner(1, 3, 18, 10))
    const restart: Restart | undefined = cue === 'kickoff'
      ? { kind: 'kickoff', team: 0, spot: { x: 0, y: 0 }, taker: '0-6' } : undefined
    const intent = decide({ tick, self, others, restart, justTouched: false, ball: { x: 0, y: 0, vx: 0, vy: 0 } })
    return { action: intent.action, ahead: sign * (intent.target.x - self.x), intent, seen }
  }
}

test('a briefly level contest need not recall an advancing outlet in either direction', () => {
  for (const sign of [1, -1] as const) {
    const step = approach(sign)
    for (let t = 0; t < 30; t++) step(t, 1, Math.min(3.5, 1 + .3 * (30 - t)))
    for (let t = 30; t <= 33; t++) {
      const request = step(t, 1, 1)
      assert.equal(request.action, 'support')
      assert(request.ahead > 0, 'The runner should keep offering a forward lane at ' + t)
    }
    for (let t = 34; t < 48; t++) step(t, 1, 1 + .3 * (t - 33))
    assert(step(48, 1, 5).ahead > 0)
  }
})

test('a rival pulling clear of a teammate at the ball cancels the old target', () => {
  for (const sign of [1, -1] as const) {
    const step = approach(sign)
    for (let t = 0; t < 32; t++)
      step(t, 1 + .28 * Math.max(0, t - 29), Math.max(.6, Math.min(3.5, 1 + .3 * (30 - t))))
    const danger = step(32, 1.84, .6)
    assert.equal(danger.action, 'support')
    assert(danger.ahead <= 0, 'Revise the target even before the whole shape turns defensive.')
    for (let t = 33; t < 48; t++) step(t, 1.84 + .28 * (t - 32), .6)
    assert.equal(step(48, 6.32, .6).action, 'cover')
  }
})

test('only observed pressure or a visible line can recall a continuing support run', () => {
  for (const sign of [1, -1] as const) {
    function ready(offside: boolean) {
      const step = approach(sign, offside)
      for (let t = 0; t <= 31; t++) step(t, 1, Math.min(3.5, 1 + .3 * Math.max(0, 30 - t)))
      return step
    }
    const open = ready(false)(32, 1, 1)
    assert(open.ahead > 0)
    assert.deepEqual(ready(false)(32, 1, 1, 'hidden'), open)
    const blocked = ready(false)(32, 1, 1, 'mark')
    assert(blocked.seen)
    assert.equal(blocked.action, 'support')
    assert(blocked.ahead <= 0)
    assert(ready(false)(32, 1, 1, 'line').ahead > 0)
    const checked = ready(true)(32, 1, 1, 'line')
    assert(checked.seen && checked.ahead < 0)
    assert(ready(false)(33, 1, 1).ahead < 0, 'A missed support decision ends the previous run.')
    assert(ready(false)(32, 1, 1, 'kickoff').intent.target.x * sign < 0)
  }
})

test('a brief loose touch differs from a rival settling with the ball', () => {
  for (const sign of [1, -1] as const) {
    const keep = approach(sign), loss = approach(sign)
    for (let t = 0; t <= 30; t++) {
      const rival = Math.min(3.5, 1 + .3 * (30 - t))
      keep(t, 1, rival)
      loss(t, 1, rival)
    }
    for (let t = 31; t < 34; t++) {
      keep(t, 1, t === 31 ? .7 : 1)
      loss(t, 1, .7)
    }
    assert.equal(keep(34, 1, 1).action, 'support')
    assert.equal(loss(34, 1, .7).action, 'cover')
  }
})
