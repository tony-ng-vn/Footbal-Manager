import assert from 'node:assert/strict'
import { hash, key, originalTrace, replay } from './replay.mjs'

function challenge(opening, selected) {
  for (const { d, alt } of selected) {
    if (d.candidates[d.win].kick.action !== 'carry') continue
    const other = d.candidates.flatMap((c, i) =>
      c.kick.action === 'pass' && i !== alt ? [i] : [])
    const priority = i => hash([opening, key(d), i].join(':'))
    if (other.length) return { d, index: other.reduce((a, b) => priority(a) < priority(b) ? a : b) }
  }
  throw new Error('No lower-ranked outlet in opening ' + opening)
}

export function pairs(base, selected) {
  const { opening } = base.control
  const extra = challenge(opening, selected)
  return selected.map(({ d, alt }) => {
    const original = originalTrace(base, d)
    const alternative = replay(base, d, alt)
    const lowerPass = d === extra.d ? replay(base, d, extra.index) : undefined
    assert.notEqual(original.plan.kick.action, alternative.plan.kick.action)
    if (opening === 49 && key(d) === 'away-6@281') {
      assert.equal(original.plan.startedAt, d.belief.tick)
      assert.equal(alternative.plan.end, d.active.end)
      assert.equal(alternative.plan.kick.route.id, d.active.kick.route.id)
    }
    return { id: key(d), original, alternative, lowerPass }
  })
}
