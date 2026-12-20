import assert from 'node:assert/strict'
import type { Belief } from '../../../../../src/small-match/model.ts'
import { makeSensor } from '../../../../../src/small-match/perception/sight.ts'
import { compare } from '../choice/rank.ts'
import type { Clip } from '../omissions/audit.ts'
import { filter } from '../omissions/sensor.ts'
import type { cuts } from './schedule.ts'

// Rebuild a private sensor at the trigger. A kept tick only permits a
// genuine update. No observation from the recording is written into it.
export function fixed({ initial, peripheral, samples }: Clip, schedule: ReturnType<typeof cuts>) {
  const start = samples[0].input.tick - 1
  const memory = structuredClone(initial)
  const { runners, dropped } = filter(start, schedule)
  for (const [id, track] of memory.runners) runners.set(id, track)
  const gaze = { direction: 0 }
  const look = makeSensor({ ...memory, runners }, peripheral, gaze)
  const ids = new Set(schedule.map(s => s.id))
  const untouched = (p: Belief['others'][number]) => !ids.has(p.id)
  const received = schedule.map(() => [] as number[])
  let observed: Belief | undefined
  for (const [i, { input, reading: { view } }] of samples.entries()) {
    assert(view.gaze !== undefined && input.tick === view.tick && input.tick === start + i + 1)
    gaze.direction = view.gaze
    observed = look(input)
    assert.deepEqual(observed.ball, view.ball)
    assert.deepEqual(observed.others.filter(untouched), view.others.filter(untouched))
    const missing: string[] = []
    for (const [j, { id, keep, through }] of schedule.entries()) {
      assert.equal(through, samples.length)
      const fresh = view.others.some(p => p.id === id && !p.age)
      if (fresh && !keep.includes(i + 1)) missing.push(id)
      if (observed.others.some(p => p.id === id && !p.age)) received[j].push(i + 1)
    }
    assert.deepEqual(dropped.filter(d => d.tick === input.tick).map(d => d.id).sort(), missing.sort())
  }
  assert(observed)
  assert.deepEqual(received, schedule.map(s => s.keep))
  const { view, entry, choose } = samples.at(-1)!.reading
  const pick = entry && view.ball?.age === 0 ? compare(choose, entry, view, observed).after : null
  const estimates = schedule.map(({ id }) => observed.others.find(p => p.id === id) ?? null)
  return { pick, estimates }
}
