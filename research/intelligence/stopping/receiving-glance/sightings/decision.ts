import assert from 'node:assert/strict'
import { compare, chosen } from '../choice/rank.ts'
import type { Reading } from '../execution/trace.ts'

// Test whole opponent tracks held at a single choice. The native ranker
// keeps the waiting player's ball, run estimates and teammates. Joining by
// ID allows both additions and deletions, even if a track has expired.
export function decision(a: Reading, b: Reading, earlier: Set<string>) {
  if (!a.entry || !b.entry || a.view.ball?.age !== 0 || b.view.ball?.age !== 0) return null
  const { choose, entry, view } = a
  const waiting = chosen(choose, entry, view)
  const immediate = chosen(b.choose, b.entry, b.view)
  const rival = (p: typeof view.others[number]) => p.team !== view.self.team
  function swap(include: (id: string) => boolean) {
    const others = [
      ...view.others.filter(p => rival(p) && !include(p.id)),
      ...b.view.others.filter(p => rival(p) && include(p.id)),
    ]
    const result = compare(choose, entry, view, { ...b.view, others })
    assert.deepEqual(result.before, waiting)
    assert(result.after)
    return result.after
  }
  assert.deepEqual(swap(() => false), waiting)
  const all = swap(() => true)
  assert.deepEqual(all, compare(choose, entry, view, b.view).after)
  const selected = swap(id => earlier.has(id))
  const rest = swap(id => !earlier.has(id))
  if (!earlier.size) {
    assert.deepEqual(selected, waiting)
    assert.deepEqual(rest, all)
  }
  return { waiting, immediate, selected, rest, all }
}
