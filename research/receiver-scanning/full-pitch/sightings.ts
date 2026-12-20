import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../src/types.ts'
import type { Belief, MatchFrame, Runner, Sight } from '../../../src/small-match/model.ts'
import { makeSensor, type SensorMemory } from '../../../src/small-match/perception/sight.ts'

type Track = Belief['others'][number]
export type Gap = { kept: Track, missed?: Track }

// This adapter reconstructs vision only. Do not guess touch or release state
// from the replay. No true velocities of the ball or other players are used.
export function image(f: MatchFrame, player: Runner): Sight {
  return { tick: f.tick, self: { ...player }, restart: f.restart, justTouched: false,
    ball: { x: f.ball.x, y: f.ball.y, vx: 0, vy: 0 },
    others: f.players.filter(p => p.id !== player.id).map(p => ({ id: p.id, number: p.number, team: p.team,
      keeper: p.keeper, facing: p.facing, x: p.x, y: p.y, vx: 0, vy: 0 })) }
}

// One independent sensor per observer. The next image reveals which tracks
// just went out of sight. Retrospectively branch each such track separately.
// The observer in the match never knows when a gap will begin.
export function observer(peripheral: number) {
  const memory: SensorMemory = { runners: new Map() }
  const see = makeSensor(memory, peripheral)
  const active = new Map<string, ReturnType<typeof makeSensor>>()
  let earlier: SensorMemory['runners'] | undefined
  let last: number | undefined
  return (sight: Sight, compare = true) => {
    if (last !== undefined) assert.equal(sight.tick, last + 1)
    last = sight.tick
    // Sensor measurements are replaced on each sighting, never mutated.
    const prior = { ...memory, runners: new Map(memory.runners) }
    const view = see(sight)
    const gaps: Gap[] = []
    if (!compare || sight.restart) active.clear()
    else if (earlier) {
      for (const p of view.others) {
        if (p.age !== 1 / TICK_HZ) continue
        const runners = new Map(prior.runners)
        const previous = earlier.get(p.id)
        if (previous) runners.set(p.id, previous)
        else runners.delete(p.id)
        active.set(p.id, makeSensor({ ...prior, runners }, peripheral))
      }
      for (const [id, read] of active) {
        const kept = view.others.find(p => p.id === id)
        if (!kept?.age) { active.delete(id); continue }
        // The entire physical image, including the occluder, stays intact.
        const alt = read(sight)
        const rest = (v: Belief) => v.others.filter(p => p.id !== id)
        assert.deepEqual(alt.ball, view.ball)
        assert.deepEqual(rest(alt), rest(view))
        const missed = alt.others.find(p => p.id === id)
        assert.ok(!missed || missed.age > kept.age)
        gaps.push({ kept, missed })
      }
    }
    earlier = !compare || sight.restart ? undefined : prior.runners
    return { view, gaps }
  }
}
