// Evaluate the lead-time hypothesis under autonomous feedback. Only the
// perceived ball and the player's own motor state are available at choice time.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { motor, type Legs } from '../../src/small-match/movement.ts'
import { stepBall } from '../../src/small-match/rules/contact.ts'
import { roll } from '../../src/small-match/perception/sight.ts'
import { sin, cos } from '../../src/small-match/angles.ts'
import { OFFSET } from '../../src/possession.ts'
import type { Belief, Boot, Intent, MatchEvent } from '../../src/small-match/model.ts'

let enabled = false,
  changed = 0,
  eligible = 0
const legs: Legs = new Map()
function probe(view: Belief, cmd: Intent) {
  const b = view.ball,
    self = view.self,
    gait = legs.get(self.id)
  if (!enabled || !b || b.age || view.restart || !gait || view.recovering || !cmd.swing || !cmd.aim)
    return cmd
  eligible++
  const fx = cos(cmd.facing),
    fy = sin(cmd.facing)
  function score(target: Intent['target']) {
    const p = { ...self },
      move = motor(new Map([[p.id, { ...gait! }]])),
      d = { ...cmd, target }
    const spent = new Set<number>()
    let start: Boot[] = [{ ...gait!, x: p.x + OFFSET * cos(p.facing), y: p.y + OFFSET * sin(p.facing) }]
    let ball = {
      position: { x: b!.x, y: b!.y, z: 0 },
      velocity: { x: b!.vx, y: b!.vy, z: 0 },
      spin: { x: 0, y: 0, z: 0 },
    }
    for (let k = 0; k < 60; k++) {
      const end = move([p], [d])
      const result = stepBall(ball, [p], [d], { start, end, spent }, p.team)
      ball = result.ball
      if (result.contacts.length)
        return Math.hypot(ball.velocity.x - 1.4 * fx * d.swing, ball.velocity.y - 1.4 * fy * d.swing)
      start = end
    }
    return Infinity
  }
  let best = score(cmd.target),
    choice = cmd
  for (const t of [0, 0.125, 0.25, 0.375, 0.5]) {
    const mark = roll(b, t),
      target = { x: mark.x - OFFSET * fx, y: mark.y - OFFSET * fy }
    const cost = score(target)
    if (cost < best) {
      choice = { ...cmd, target }
      best = cost
    }
  }
  if (choice !== cmd) changed++
  return choice
}
Object.assign(globalThis, {
  foundationProbe: probe,
  foundationMotor: () => {
    legs.clear()
    return motor(legs)
  },
})
const hook = registerHooks({
  load(url, ctx, next) {
    const brain = url.endsWith('/src/small-match/player.ts')
    if (!brain && !url.endsWith('/src/small-match/engine.ts')) return next(url, ctx)
    const key = brain
      ? 'options.record?.(belief, copyIntent(intent))\n      return intent'
      : 'const move = motor()'
    const source = readFileSync(new URL(url), 'utf8')
    assert.equal(source.split(key).length, 2)
    return {
      format: 'module-typescript',
      shortCircuit: true,
      source: source.replace(
        key,
        brain
          ? 'const revised=globalThis.foundationProbe(belief,intent);options.record?.(belief,copyIntent(revised));return revised'
          : 'const move = globalThis.foundationMotor()',
      ),
    }
  },
})
const { match, reference } = await import('../../src/eleven/match.ts')
const { play } = await import('../../src/small-match/index.ts')
hook.deregister()
function run(seed: number, count: number, on: boolean) {
  enabled = on
  eligible = changed = 0
  const before = performance.now()
  const events: MatchEvent[] =
    count === 6
      ? play(seed, 45).events
      : Array.from(match(reference(seed), { seconds: 45 })).flatMap((s) => s.events)
  const ms = performance.now() - before
  const number = (k: string) => events.filter((e) => e.kind === k).length
  const touches = events.filter((e) => e.kind === 'touch' || e.kind === 'strike')
  const repeats = touches.filter(
    (e, i) => i && e.time - touches[i - 1].time < 0.1 && e.player === touches[i - 1].player,
  ).length
  return {
    seed,
    count,
    on,
    changed,
    eligible,
    ms,
    repeats,
    touches: number('touch'),
    strikes: number('strike'),
    goals: number('goal'),
    events,
  }
}
for (const count of [6, 22])
  for (const seed of [42, 83167, 940731]) {
    for (const on of [false, true]) {
      const { events, ...summary } = run(seed, count, on)
      if (seed === 940731) assert.deepEqual(run(seed, count, on).events, events)
      console.log(JSON.stringify(summary))
    }
  }
