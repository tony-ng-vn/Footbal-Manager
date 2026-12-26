import assert from 'node:assert/strict'
import test from 'node:test'
import { probe, race } from './switch-probe.mjs'
import { trigger } from './retention.mjs'

const pass = { kick: { route: { id: 'b', risk: .8 } }, utility: -1 }
const carry = { kick: { action: 'carry' }, utility: 1 }
const menu = { belief: { tick: 11, self: { id: 'a' } }, prior: pass, candidates: [pass, carry], win: 1 }
const facts = { routes: [{ id: 'b', status: 'known' }] }
const hold = () => probe('a', { tick: 10, target: 'b' }, pass.kick, [])

test('retaining a receiver respects disappearance and never reacquires after interruption', () => {
  const p = hold()
  p.before(11, [{ kind: 'control', player: 'a' }])
  assert.equal(p.choose(menu, facts), 0)
  assert.equal(p.choose({ ...menu, candidates: [carry], win: 0 }, { routes: [] }), undefined)
  assert.equal(p.choose(menu, facts), undefined)
  for (const event of [{ kind: 'strike', player: 'a' }, { kind: 'touch', player: 'x' }, { kind: 'out' }]) {
    const watch = hold()
    watch.before(11, [event])
    assert.equal(watch.choose(menu, facts), undefined)
  }
})

test('a new lead for the same receiver does not count as a departure', () => {
  const p = hold()
  assert.equal(p.choose({ ...menu, win: 0 }, facts), undefined)
  assert.equal(p.changedAt, undefined)
  assert.equal(p.rankings[0].winner, 'b')
  assert.equal(p.choose({ ...menu, prior: undefined }, facts), undefined)
})

test('the cause of a new ranking is distinct from the winning score', () => {
  assert.equal(trigger({ expired: true, error: .8 }), 'expiry and deviation')
  assert.equal(trigger({ expired: true, error: .7 }), 'expiry')
  assert.equal(trigger({ priorRisk: .1, risk: .5 }), 'risk')
  assert.equal(trigger({ priorRisk: .1, offside: false }), 'missing route')
})

test('mixed sightings keep the same absolute release time for both runners', () => {
  const initial = { forecast: { delay: .75 }, receiver: 0, rivals: 0 }
  const later = {
    receiver: .25, rivals: .25,
    passPath(_, receiver, rivals, field, rivalDelay, receiverDelay) {
      assert.equal(receiver + receiverDelay, .75)
      assert.equal(rivals + rivalDelay, .75)
      return { risk: receiver + 2 * rivals }
    }
  }
  assert.deepEqual(race(initial, later, .25), { initial: 0, receiver: .25, rivals: .5, both: .75 })
  assert.equal(race(initial, later, 1), undefined)
})
