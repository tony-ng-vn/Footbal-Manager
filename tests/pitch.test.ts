import assert from 'node:assert/strict'
import test from 'node:test'
import { firstExit, waitForHalfway } from '../src/small-match/rules/boundary.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'
import { nearbyPost } from '../src/small-match/rules/frame.ts'
import type { Restart, Runner } from '../src/small-match/model.ts'

const full = { length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44 }
const v = (x = 0, y = 0, z = 0) => ({ x, y, z })

test('the same contact sweep uses the supplied goal and keeps other matches independent', () => {
  for (const pitch of [full, { length: 61, width: 41, goalWidth: 5, goalHeight: 2.05 }]) {
    const end = pitch.length / 2
    const shot = (x: number, y: number, z = 0) => stepBall(
      { position: v(x, y, z), velocity: v(40), spin: v() }, [], [],
      { start: [], end: [], spent: new Set() }, 0, undefined, pitch, -1)
    assert(!shot(15.8, 2.05).exit)
    assert(!shot(15.8, 2.05).frameHits)
    assert.equal(shot(end - .2, pitch.goalWidth / 2 + .05).frameHits?.[0].part, 'post')
    assert.equal(shot(end - .2, 0, pitch.goalHeight - .05).frameHits?.[0].part, 'bar')
    assert(nearbyPost(v(end, pitch.goalWidth / 2 + .15), .32, pitch))
    assert.equal(shot(end - .2, 0).exit?.team, 1)
    assert(nearbyPost(v(16, 2.05), .32))
  }
})

test('ends, last touch, whole-ball crossings and the centre circle govern restarts', () => {
  for (const sign of [1, -1] as const) {
    const cross = (y: number, last: 0 | 1) => firstExit(v(52 * sign, y), v(53 * sign, y), last, full, sign)
    assert.equal(cross(0, 1)?.team, 0)
    assert.equal(cross(4, 1)?.next.kind, 'corner')
    assert.equal(cross(4, 0)?.next.kind, 'goal-kick')
    assert.equal(firstExit(v(20, 34), v(20, 34.1), 1, full, sign), undefined)
    assert.equal(firstExit(v(20, 34), v(20, 34.2), 1, full, sign)?.next.team, 0)
    const restart: Restart = { kind: 'kickoff', spot: v(), team: 0, taker: 'a' }
    const other: Runner = { ...v(7 * sign), team: 1, number: 8, id: 'd', keeper: false, vx: 0, vy: 0, facing: 0 }
    assert(waitForHalfway(restart, [other], sign, 9.15))
    other.x = 10 * sign
    assert(!waitForHalfway(restart, [other], sign, 9.15))
    other.x *= -1
    assert(waitForHalfway(restart, [other], sign, 9.15))
  }
})
