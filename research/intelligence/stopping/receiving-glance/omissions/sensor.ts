import assert from 'node:assert/strict'
import type { Belief, Sight, Team } from '../../../../../src/small-match/model.ts'
import { makeSensor, type SensorMemory } from '../../../../../src/small-match/perception/sight.ts'
import { changes } from '../windows/history.ts'
import type { Cut } from './schedule.ts'

type Drop = { id: string, tick: number }

// The native sensor calls set once per visible player. The whole scene
// still participates in occlusion and the native expiry rule still runs.
export function filter(start: number, cuts: Cut[]) {
  const schedule = new Map(cuts.map(c => [c.id, c]))
  const dropped: Drop[] = []
  const runners: SensorMemory['runners'] = new Map()
  const save = runners.set.bind(runners)
  runners.set = (id, track) => {
    const cut = schedule.get(id), offset = track.tick - start
    if (cut && offset > 0 && offset <= cut.through && !cut.keep?.includes(offset)) {
      dropped.push({ tick: track.tick, id })
      return runners
    }
    return save(id, track)
  }
  return { runners, dropped }
}

// An ordinary sensor reads the entire scene on the achieved gaze.
// For denied updates only, compare with the native projection of the
// previous reading. Keep this independent reconstruction for the next tick.
export function witness(start: number, cuts: Cut[], peripheral: number) {
  const gaze = { direction: 0 }
  const memory: SensorMemory = { runners: new Map() }
  const look = makeSensor(memory, peripheral, gaze)
  return (input: Sight, view: Belief, dropped: Drop[]) => {
    const { tick } = input
    assert(typeof view.gaze === 'number' && tick === view.tick)
    gaze.direction = view.gaze
    const denied = new Set(cuts.filter(c => tick > start && tick - start <= c.through &&
      !c.keep?.includes(tick - start)).map(c => c.id))
    const old = new Map([...denied].flatMap(id => {
      const last = memory.runners.get(id)
      return last ? [[id, last] as const] : []
    }))
    const current = look(input)
    assert.deepEqual(current.ball, view.ball)
    const missing = current.others.filter(p => !p.age && denied.has(p.id)).map(p => p.id)
    assert.deepEqual(dropped.filter(d => d.tick === tick).map(d => d.id).sort(), missing)
    if (!missing.length) {
      assert.deepEqual(view.others, current.others)
      return
    }
    // The empty scene is used solely for stale rival estimates.
    const previous = makeSensor({ runners: old })({ ...input, others: [] })
    const expected = current.others.filter(p => !denied.has(p.id)).concat(previous.others)
    expected.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    assert.deepEqual(view.others, expected)
    for (const id of missing) {
      const track = old.get(id)
      if (track) memory.runners.set(id, track)
      else memory.runners.delete(id)
    }
  }
}

// The command at the split still uses the same physical inputs.
export function residue(full: Belief['others'][], held: Belief['others'][], team: Team, split: number | null) {
  const offset = Math.min(full.length - 1, held.length - 1, split ?? Infinity)
  assert(offset >= 0)
  return { offset, ...changes(full[offset], held[offset], team) }
}
