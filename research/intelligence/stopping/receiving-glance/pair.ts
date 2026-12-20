import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { Belief, Intent } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'

export type Decision = { view: Belief, plan: Intent }

export function detect(bearing: (view: Belief) => number | undefined) {
  const used = new Set<string>()
  return (parent: Decision, shadow: Decision) => {
    const { view, plan } = parent
    if (used.has(view.self.id) || view.tick > 54 * TICK_HZ) return false
    assert.deepEqual(parent, shadow)
    if (plan.action !== 'receive' || view.restart) return false
    const angle = bearing(view)
    if (angle === undefined) return false
    assert(Number.isFinite(angle) && view.ball?.age === 0)
    used.add(view.self.id)
    return true
  }
}

// Compact checksums keep a full match of private histories out of memory.
// Preserve negative zero since it can affect bearings at an axis.
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value,
  (_, v) => Object.is(v, -0) ? '-0' : v)).digest('hex')

export function stamp<T extends { frame: { intents: unknown[] } }>(sample: T, inputs: unknown[], decisions: Decision[]) {
  const { frame, ...events } = sample
  const { intents, ...physical } = frame
  return { before: digest([inputs, physical, events]), after: digest([decisions, intents]) }
}

export function verify(parent: ReturnType<typeof stamp>, branch: ReturnType<typeof stamp>, next: boolean) {
  assert.equal(parent.before, branch.before, 'Physical inputs or delivered events changed')
  if (!next) assert.equal(parent.after, branch.after, 'Private views or decisions changed before the glance')
}
