import assert from 'node:assert/strict'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { gap, horizons, type Point, type Sightings } from './memory.ts'

const tick = (seconds: number) => Math.round(seconds * TICK_HZ)
export const lastLook = tick(2 * gap)
const targets = horizons.map(h => lastLook + tick(h))

export function trial(seed: number, runTicks: number) {
  const options = passOptions(targets[0], runTicks)
  const samples = recordPossession(passStart(seed), options)
  const observe = (t: number) => samples[t].decisions.find(d => d.seen.self.id === options.passerId)!.seen
  const current = observe(lastLook)
  const ball = current.position
  const mate = current.others.find(p => p.team === current.self.team)!
  const dx = mate.x - ball.x, dy = mate.y - ball.y
  const length = Math.hypot(dx, dy)
  const project = (x: number, y: number): Point => [(x*dx + y*dy) / length, (y*dx - x*dy) / length]
  const position = (p: {x:number, y:number}) => project(p.x - ball.x, p.y - ball.y)
  const [first, previous, now] = [0, tick(gap), lastLook].map(t => {
    const sight = observe(t)
    const receiver = sight.others.find(p => p.team === sight.self.team)!
    assert.ok(sight.position.x === ball.x && sight.position.y === ball.y &&
      receiver.x === mate.x && receiver.y === mate.y, 'The sighting frame moved')
    return sight.others.find(p => p.team !== sight.self.team)!
  })
  const seen: Sightings = {
    now:position(now), previous:position(previous), first:position(first),
    velocity:project(now.vx, now.vy), previousVelocity:project(previous.vx, previous.vy),
  }

  // Labels use recorded world coordinates, never a frame that follows the kick.
  const truth = targets.map(t => {
    assert.equal(samples[t]?.frame.tick, t, 'Missing target for ' + seed)
    return position(samples[t].frame.players.find(p => p.id === now.id)!)
  })
  const {received, kickTime} = outcome(samples.at(-1)!)
  return {seen, truth, runTicks, received, kickTime}
}
export type Trial = ReturnType<typeof trial>
