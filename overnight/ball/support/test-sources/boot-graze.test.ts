import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, type Ball } from '../src/physics/types.ts'
import { contactDistance, type Boot, type Runner, type Intent } from '../src/small-match/model.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'
import { advance } from '../src/small-match/turf.ts'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const player: Runner = { id: 'block', team: 0, number: 6, keeper: false, x: -.4, y: 0, vx: 0, vy: 0, facing: 0 }
const hold: Intent = { action: 'hold', target: player, facing: 0, swing: 0, reason: 'Wait.' }
const boot: Boot = { x: 0, y: 0, phase: 0, swing: 0, plant: -1 }

test('a spinning flight must actually graze the boot between clear endpoints', () => {
  function graze(y: number, spin: number, delay = 0) {
    const ball: Ball = { position: v(.06, y, .118), velocity: v(-10, 0, -1), spin: v(0, 0, spin) }
    advance(ball, { surface: 'dry', wind: v() }, delay)
    const { contacts } = stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    return contacts.map(c => {
      assert(Math.hypot(c.position.x, c.position.y) <= contactDistance + 1e-10)
      return delay + c.fraction * DT
    })
  }
  assert.deepEqual(graze(.210033, 35), [])
  const [hit] = graze(.20997, -35)
  assert(hit > .0058 && hit < .006)
  assert(Math.abs(graze(.20997, -35, .002)[0] - hit) < 1e-6)
  assert.deepEqual(graze(.20998, -35), [])
})
