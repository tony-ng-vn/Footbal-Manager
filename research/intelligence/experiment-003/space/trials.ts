// Only this offline harness knows the instructions and actual results.
import assert from 'node:assert/strict'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { finishPossession, observe, recordPossession, type Observation, type Sample } from '../../../../src/possession.ts'
import { defenseFor } from '../../../../src/stopping.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { byDepth, race } from './space.ts'

export function play(seed: number, ticks: number = defenseFor(seed), long = false) {
  const options = passOptions(0, ticks)
  const samples = recordPossession(passStart(seed, false, long), options)
  const passer = (s: Sample) => s.decisions.find(d => d.seen.self.id === options.passerId)!.seen
  const frame = samples.find(s => {
    const v = passer(s).velocity
    return Math.hypot(v.x, v.y) > 1
  })
  assert.ok(frame && frame.touches.length === 1, 'No exclusive moving-ball view at ' + seed)
  const seen = passer(frame)
  assert.equal(frame.touches[0].player, seen.self.id)
  assert.equal(frame.touches[0].action, 'pass')
  const end = samples.at(-1)!
  return { frame, seen, ticks, end }
}

function labels(seen: Observation, end: Sample, index: number, start: number) {
  const [a, b] = byDepth(seen)
  const touch = end.touches[index]
  const next = touch?.player
  const y = [next === a.id, next === b.id, end.control === a.id, end.control === b.id].map(Number)
  return { y, time: touch ? touch.time - start : null, nearDefends: a.team !== seen.self.team }
}

export function outcome({ frame, seen, end }: ReturnType<typeof play>) {
  return labels(seen, end, 1, frame.frame.tick / TICK_HZ)
}

export function trial(seed: number, ticks?: number, long = false) {
  const opening = play(seed, ticks, long)
  return { query: race(opening.seen), ...outcome(opening) }
}

export type Trial = ReturnType<typeof trial>

// Rebase BOTH worlds at the same instant. Only the simulator needs real
// ball spin and remaining run time. Neither reaches the query.
export function restart({ frame, seen, ticks }: ReturnType<typeof play>, swap: boolean): Trial {
  const [a, b] = byDepth(seen)
  assert.equal(a.id, 'away-3')
  const identity = ({ team, id, number }: Observation['self']) => ({ team, id, number })
  const near = { ...a, ...identity(swap ? b : a) }
  const far = { ...b, ...identity(swap ? a : b) }
  const world = { players: [seen.self, near, far], ball: frame.ball }
  const current = observe(world, seen.self, false)
  const query = race(current)
  const end = finishPossession(world, {
    passerId: seen.self.id, waitTicks: 0, runnerId: near.id, runTicks: Math.max(0, ticks - frame.frame.tick),
  })
  return { query, ...labels(current, end, 0, 0) }
}
