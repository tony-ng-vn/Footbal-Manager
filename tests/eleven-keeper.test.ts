import assert from 'node:assert/strict'
import test from 'node:test'
import { drill, rolling, runner } from '../research/contact/drills.ts'
import { intensity, possession } from '../src/eleven/coaching.ts'
import { squadBrain } from '../src/eleven/decisions.ts'
import { regulation as pitch } from '../src/eleven/formation.ts'
import type { Ball } from '../src/physics/types.ts'
import { simulate } from '../src/small-match/engine.ts'
import type { Belief, Direction, Intent, Point } from '../src/small-match/model.ts'
import { TICK_HZ } from '../src/types.ts'

const ends = [1, -1] as const
const keeper = (sign: Direction) => ({ ...runner(-50.5 * sign, 0, sign > 0 ? 0 : Math.PI, 0, 0, 1), keeper: true })

// Mirror the tactical lanes with the drill, keeping the same duties and abilities.
function orient(plan: typeof possession, mirror: boolean) {
  if (!mirror) return plan
  const copy = structuredClone(plan)
  for (const role of copy.roles)
    for (const anchor of [role.home, role.attack, role.defend]) anchor[1] *= -1
  return copy
}

function home(sign: Direction, mirror = false) {
  const trace: { view: Belief, intent: Intent }[] = []
  const brain = squadBrain(0, sign, pitch, orient(possession, mirror), new Map(), (view, intent) => {
    if (view.self.keeper) trace.push({ view, intent })
  })
  return { brain, trace }
}

// The first player supplies the previous touch. Both sides decide from tick zero.
function play(sign: Direction, ball: Ball, seconds: number, outletY?: number) {
  const mirror = outletY !== undefined && outletY * sign < 0
  const players = [runner(-15.5 * sign, (mirror ? -12 : 12) * sign, sign > 0 ? Math.PI : 0, 0, 1, 9), keeper(sign)]
  if (outletY !== undefined) players.push(runner(-31.5 * sign, outletY, sign > 0 ? 0 : Math.PI, 0, 0, 4))
  const { options, from } = drill({ players, ball, seconds, command() { throw Error('Expected autonomous decisions') } })
  const { brain, trace } = home(sign, mirror)
  options.period = { players, pitch, homeDirection: sign, circle: pitch.circle, opening: 1,
    startTick: 0, score: [0, 0], offside: true }
  options.brains = [brain, squadBrain(1, sign, pitch, orient(intensity, mirror), new Map())]
  return { ...simulate(options, { from }), trace }
}

test('the keeper steps out and closes the angle on either side before contact', () => {
  for (const sign of ends) for (const flank of ends) {
    const ball = rolling(-25.5 * sign, 9 * flank, -9 * sign, -3 * flank)
    const { trace, events } = play(sign, ball, .75)
    const start = trace[0].view.self, end = trace.at(-1)!.view.self
    const goal = -sign * pitch.length / 2
    const gap = (p: Point) => Math.abs(p.y - ball.position.y * (p.x - goal) / (ball.position.x - goal))
    assert.equal(events.length, 0)
    assert(gap(trace[0].intent.target) < gap(start), 'choose a position across the shooting line')
    assert(sign * (end.x - start.x) > 0, 'advance from goal')
    assert(gap(end) < gap(start), 'move towards the line from the ball to the middle of goal')
  }
})

test('only a physical block alters the path of a shot inside the posts', () => {
  for (const sign of ends) {
    // From rest the keeper cannot cover three metres sideways before the crossing.
    const shot = (y: number) => play(sign, rolling(-46.5 * sign, y, -15 * sign), .5)
    const central = shot(0), offset = shot(3 * sign)
    const [hit] = central.events, [crossing] = offset.events
    assert(hit && hit.player === central.trace[0].view.self.id && (hit.kind === 'touch' || hit.kind === 'strike'))
    assert(crossing && crossing.kind === 'goal')
    assert.equal(crossing.position.y, 3 * sign)
    const after = Math.floor(hit.time * TICK_HZ) + 1
    assert(after < crossing.time * TICK_HZ)
    for (let t = 0; t < after; t++) assert.equal(central.frames[t].ball.x, offset.frames[t].ball.x)
    assert(sign * (central.frames[after].ball.x - offset.frames[after].ball.x) > 0, 'the block slows the ball')
  }
})

test('after a block the keeper can strike a pass towards the visible outlet on either flank', () => {
  for (const sign of ends) for (const flank of ends) {
    // Allow a settling touch before distribution. The outlet must still come from a real strike.
    const { events, trace, frames } = play(sign, rolling(-44.5 * sign, 0, -6 * sign), 2.5, 7 * flank)
    const id = trace[0].view.self.id
    const touch = events.find(e => e.player === id && e.kind === 'touch')
    const pass = events.find(e => e.player === id && e.kind === 'strike' && e.action === 'pass')
    assert(touch)
    const after = trace.find(({ view }) => view.tick / TICK_HZ > touch.time)!.view
    assert.equal(after.ball?.vx, 0, 'discard the incoming velocity at the block')
    assert(frames.every(frame => frame.players[2].y * flank > 0), 'the outlet stays on the offered flank')
    assert(pass && touch.time < pass.time, 'a real contact precedes the outlet strike')
    const choice = trace.find(({ view, intent }) => view.tick / TICK_HZ > touch.time && intent.action === 'pass')
    assert(choice?.intent.aim && choice.view.tick / TICK_HZ <= pass.time)
    assert(choice.intent.aim.y * flank > 0)
    assert(choice.view.others.some(p => p.team === choice.view.self.team && p.age === 0 && p.y * flank > 0))
    assert(frames.at(-1)!.ball.y * flank > 0, 'the ball travels towards the offered side')
  }
})

test('screened paths give the same decision through stale and missing sightings until the ball reappears', () => {
  for (const sign of ends) {
    function watch(flank: number) {
      const { brain, trace } = home(sign)
      const decide = brain(), self = keeper(sign)
      // Isolate the sensor with two clear sightings, one second behind a player and a clear view again.
      for (let tick = 0; tick <= TICK_HZ + 2; tick++) {
        const hidden = tick >= 2 && tick < TICK_HZ + 2
        const screen = runner(-47 * sign, hidden ? 0 : .3, 0, 0, 1, 9)
        const y = tick < 2 ? 0 : .1 * flank
        const ball = { x: -(33 + tick * .25) * sign, y, vx: -5 * sign, vy: 0 }
        decide({ tick, self, others: [screen], ball, justTouched: false })
      }
      return trace
    }
    const left = watch(-1), right = watch(1)
    assert.equal(left[0].view.ball?.vx, 0, 'velocity needs a second sighting')
    assert(left[1].view.ball && left[1].view.ball.vx * sign < 0)
    assert.equal(left[2].view.ball?.age, 1 / TICK_HZ)
    assert.equal(left.at(-2)!.view.ball, undefined)
    assert.equal(left.at(-2)!.intent.swing, 0)
    assert.deepEqual(left.slice(0, -1), right.slice(0, -1))
    assert.equal(left.at(-1)!.view.ball?.age, 0)
    assert.equal(right.at(-1)!.view.ball?.age, 0)
    assert.notDeepEqual(left.at(-1)!.intent.target, right.at(-1)!.intent.target)
  }
})
