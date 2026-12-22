import assert from 'node:assert/strict'
import test from 'node:test'
import { simulate, type MatchState } from '../src/small-match/engine.ts'
import { play, trackBall, watch } from '../src/small-match/index.ts'
import type { Belief, Runner, Sight } from '../src/small-match/model.ts'
import { motor, type Legs } from '../src/small-match/movement.ts'
import { makeBrain, playerMemory } from '../src/small-match/player.ts'
import { support } from '../src/small-match/team.ts'
import { TICK_HZ } from '../src/types.ts'

const runner = (id: string, x: number, y: number): Runner =>
  ({ id, x, y, team: 0, number: 7, vx: 0, vy: 0, keeper: false, facing: 0 })

function scene(tick: number, hidden = true, blocked = false): Sight {
  const others = hidden ? [runner('outlet', -2, 3)] : []
  if (blocked) others.push(runner('screen', -1, 1.5))
  return { tick, self: runner('me', 0, 0), others, justTouched: false,
    ball: { x: 2, y: -2, vx: -8, vy: 4 } }
}

test('a request affects only later images and can find an outlet at the cost of the ball', () => {
  const run = (hidden: boolean, blocked = false) => {
    const views: Belief[] = []
    const decide = makeBrain(support, {
      attention: () => Math.PI / 2, observe: v => views.push(v),
    })()
    for (let t = 0; t <= 5; t++) decide(scene(t, hidden, blocked))
    return views
  }
  const present = run(true), empty = run(false)
  assert.equal(present[0].gaze, 0)
  assert.deepEqual(present[0], empty[0])
  assert.deepEqual(present.map(b => b.gaze), empty.map(b => b.gaze))
  assert.ok(present[1].gaze! > 0 && present[1].gaze! < Math.PI / 4)
  assert.equal(present[5].gaze, Math.PI / 2)
  assert.equal(present[5].others[0].id, 'outlet')
  assert.ok(present[5].ball!.age > 0)
  assert.deepEqual(run(true, true)[5].others.map(p => p.id), ['screen'])
})

test('gaze takes the short turn across the angle seam and cannot turn behind the torso', () => {
  const views: Belief[] = []
  const decide = makeBrain(support, {
    attention: b => b.tick ? 0 : -Math.PI + .1, observe: b => views.push(b),
  })()
  for (let t = 0; t < 10; t++) {
    const sight = scene(t)
    sight.self.facing = Math.PI - .1
    decide(sight)
  }
  assert.ok(Math.abs(views[1].gaze! - (Math.PI + .1)) < 1e-10)
  const last = views.at(-1)!
  assert.ok(Math.abs(last.gaze! - last.self.facing + 105 * Math.PI / 180) < 1e-10)
})

test('ordinary play and the inspector agree with gaze off and on', () => {
  const original = play(42, 5)
  assert.deepEqual(play(42, 5, { attention: () => undefined }), original)
  assert.equal('gaze' in watch(42, 1).frames[0].beliefs[0], false)
  const options = { attention: (b: Belief) => b.self.facing + 1.5 }
  const observed = watch(42, 5, options)
  assert.ok(observed.frames[2].beliefs.every(b => b.gaze !== undefined && b.gaze !== b.self.facing))
  const physical = { ...observed, frames: observed.frames.map(({ beliefs, ...frame }) => frame) }
  assert.deepEqual(physical, play(42, 5, options))
  assert.notDeepEqual(physical.frames.map(f => f.intents), original.frames.map(f => f.intents))
})

test('a copied match replays an unfinished gaze turn with the same beliefs, decisions and events', () => {
  const seed = 42, cut = 31, seconds = 5
  type Snapshot = { state: MatchState, minds: ReturnType<typeof playerMemory>[], legs: Legs }
  let snapshot: Snapshot | undefined
  function run(at?: Snapshot) {
    const minds: Snapshot['minds'] = at?.minds ?? [], legs: Legs = at?.legs ?? new Map()
    const views: Belief[] = []
    const make = makeBrain(support, {
      attention: b => b.self.facing + (b.tick < cut - 1 ? 1 : -1),
      observe: b => { if (b.tick >= cut) views.push(b) },
    })
    let i = 0
    const brain = () => {
      const mind = minds[i] ??= playerMemory()
      i++
      return make(mind)
    }
    const game = simulate({ seed, seconds, brains: [brain, brain], motor: () => motor(legs) }, {
      from: at?.state,
      before: state => {
        if (!at && state.tick === cut) snapshot = structuredClone({ state, minds, legs })
      },
    })
    return { views, frames: game.frames.filter(f => f.tick >= cut), events: game.events.filter(e => e.time >= cut / TICK_HZ) }
  }
  const original = run()
  assert.ok(snapshot)
  assert.ok(original.views[0].gaze !== undefined)
  assert.deepEqual(run(structuredClone(snapshot)), original)
})

test('peripheral width and the achieved bearing both constrain the same image', () => {
  function look(peripheral: number) {
    const views: Belief[] = []
    const decide = makeBrain(support, {
      peripheral, attention: () => Math.PI / 2, observe: v => views.push(v),
    })()
    for (let tick = 0; tick < 2; tick++) {
      decide({ ...scene(tick), others: [runner('outlet', -3, 4)] })
    }
    return views
  }
  const wide = look(-.15), narrow = look(.15)
  assert.deepEqual(wide[0], narrow[0])
  assert.equal(wide[0].others.length, 0)
  assert.equal(wide[1].gaze, narrow[1].gaze)
  assert.deepEqual(wide[1].others.map(p => p.id), ['outlet'])
  assert.equal(narrow[1].others.length, 0)
})

test('looking around keeps a teammate behind the shoulder in mind without losing the ball', () => {
  // A teammate walks from the edge of the view to behind the left shoulder. The ball rests ahead.
  const sight = (tick: number): Sight => {
    const bearing = (100 + Math.min(50, 5 * tick)) * Math.PI / 180
    return { tick, self: runner('me', 0, 0), justTouched: false, ball: { x: 5, y: 0, vx: 0, vy: 0 },
      others: [runner('outlet', 3 * Math.cos(bearing), 3 * Math.sin(bearing))] }
  }
  const run = (lookAround: boolean, attention = trackBall) => {
    const views: Belief[] = []
    const decide = makeBrain(support, { attention, lookAround, observe: v => views.push(v) })()
    for (let t = 0; t <= 2 * TICK_HZ; t++) decide(sight(t))
    return views
  }
  const plain = run(false), around = run(true)
  assert.deepEqual(plain.at(-1)!.others, [])
  assert.ok(around.at(-1)!.others[0].age <= .1)
  assert.ok(around.every(v => v.ball?.age === 0))
  // A glance asked for its own reason is left alone.
  const glance = () => -1
  assert.deepEqual(run(true, glance), run(false, glance))
})
