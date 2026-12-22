// Separate the requested swing from execution. One player makes the same
// run and asks for the same square pass at different points in the approach.
import assert from 'node:assert/strict'
import { regulation } from '../../../src/eleven/formation.ts'
import { DT } from '../../../src/physics/types.ts'
import { stream, substeps } from '../../../src/small-match/engine.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { passTime } from '../../../src/small-match/perception/reach.ts'
import { drill, request, rolling, runner } from '../../contact/drills.ts'
import { meter } from '../../intelligence/stopping/release-time/power.ts'
import { loadAt, type Stroke } from '../../intelligence/stopping/release-time/timing.ts'

function attempt(cue: number) {
  const swing = 11
  const { from, options } = drill({
    players: [runner(-1.15, 0)], ball: rolling(0, 0), seconds: 9,
    command: (_, t) => request({ x: -.48, y: 0 }, 0, t >= cue ? swing : 0)
  }, 9863199)
  options.period = { pitch: regulation, homeDirection: 1, circle: regulation.circle, opening: 0,
    players: from.players, startTick: 0, score: [0, 0] }
  const instrument = meter()
  let strokes: Stroke[] = [], first: Stroke | null = null
  const path: number[] = [0]
  let speed = 0
  const events = []
  for (const sample of stream({ ...options, motor: () => instrument.wrap(motor()) }, {
    from,
    before(state) { strokes = instrument.before(state) },
    inspect(end, ball) {
      instrument.inspect(end)
      path[end] = ball.position.x
      speed = Math.hypot(ball.velocity.x, ball.velocity.y)
    }
  })) {
    for (const event of sample.events) {
      if (event.kind !== 'strike' && event.kind !== 'touch') continue
      if (!events.length) first = loadAt(event, strokes)
      events.push(event)
    }
  }
  const hit = events[0], end = first?.end
  const isolated = events.length === 1 && speed === 0
  if (hit?.kind === 'strike') assert(first)
  const times = [10, 20, 30, 40].map(metres => {
    const step = path.findIndex(d => d >= metres)
    return { metres, requested: passTime(metres, swing) ?? null,
      achieved: first ? passTime(metres, first.swing) ?? null : null,
      measured: isolated && step >= 0 ? step * DT - hit.time : null }
  })
  return { cue, intendedSwing: swing, contacts: events.length, first: hit ?? null,
    achievedSwing: first?.swing ?? null, substep: end ? (end - 1) % substeps : null,
    fraction: end ? hit.time / DT - (end - 1) : null,
    isolatedStop: isolated ? path.at(-1) : null, times }
}
console.log(JSON.stringify([0, .25, .35, .4, .45, .5, .55, .6].map(attempt), null, 2))
