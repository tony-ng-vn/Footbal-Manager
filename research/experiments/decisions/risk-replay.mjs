import assert from 'node:assert/strict'
import { fork } from './replay.mjs'
import { trigger } from './retention.mjs'

// Only the exact risk crossing is suppressed. The ordinary controller still
// handles a shifted receiver and every subsequent recheck, including expiry.
export function riskReplay({ carry, held, menu, index, ordinary, change, checks }) {
  if (!change || trigger(change.reset) !== 'risk') return { checks }
  const { at, reset } = change
  const id = carry.self.id
  const target = menu.candidates[index].kick.route.id
  const test = {
    reference: ordinary.frames,
    before() {}, start() {}, observe() {}, reset() {}, choose() {},
    skip(belief, prior, revised) {
      if (belief.self.id !== id || belief.tick !== at) return false
      assert.equal(this.changedAt, undefined)
      assert.equal(prior.id, target)
      assert.equal(prior.risk, reset.priorRisk)
      assert.equal(revised.risk, reset.risk)
      this.changedAt = at
      return true
    }
  }
  const skipped = fork(held, menu, index, undefined, test)
  assert.equal(test.changedAt, at)
  // Read physical states only after both runs, up to the verified fork.
  const world = ordinary.frames.slice(menu.belief.tick, at + 1).map(({ frame }) =>
    frame.players.filter(p => p.team !== carry.self.team))
  return { checks, change, world, skipped }
}
