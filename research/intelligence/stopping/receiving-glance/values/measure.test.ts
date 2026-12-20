import assert from 'node:assert/strict'
import test from 'node:test'
import { highest, measure, type Bid } from './measure.ts'
import { advantage, change } from './margin.ts'

function offer(id: string | null, benefit: number, cost = 0, risk = 0, swing = 2.7): Bid {
  const kick = { action: id ? 'pass' as const : 'carry' as const, aim: { x: 3, y: 0 }, swing, reason: '' }
  return { kick, receiver: id, pressure: 0, delay: cost / 2, benefit, cost, risk, utility: benefit - cost - 5 * risk }
}

const original = (list: Bid[]) => list.map(({ kick, receiver, benefit }) => ({ kick, receiver, benefit }))

test('the first exact maximum wins even when two options look identical', () => {
  const a = offer(null, 5), b = offer(null, 5), c = offer('m', 6, 1)
  assert.equal(highest([a, b, c]), a)
  assert.equal(highest([c, b, a]), c)
  const menu = original([a, b, c])
  assert.throws(() => measure([a, b, c], b.kick, menu))
  assert.throws(() => measure([{ ...c, utility: 4 }], c.kick, original([c])))
  const invalid = { ...c, benefit: Infinity, utility: Infinity }
  assert.throws(() => measure([invalid], c.kick, original([invalid])))
  assert.equal(measure([a, b, c], a.kick, menu).length, 3)
})

test('a reordered or missing losing shot is detectable even with the same winner and outlets', () => {
  const winner = offer('m', 5), carry = offer(null, 3), shot = offer(null, 2)
  shot.kick.action = 'shoot'
  const reference = original([winner, carry, shot])
  assert.throws(() => measure([winner, shot, carry], winner.kick, reference))
  assert.throws(() => measure([winner, carry], winner.kick, reference))
  assert.equal(measure([winner, carry, shot], winner.kick, reference).length, 3)
})

test('the same pass can win despite losing value when the best carry changes', () => {
  const original = [offer(null, 5, 0, 0, 4), offer(null, 2), offer('m', 4), offer('n', 3)]
  const updated = [offer(null, 5, 1, .5), offer(null, 2), offer('m', 4, 0, .25), offer('n', 1)]
  const a = advantage(original, 'm')!, b = advantage(updated, 'm')!
  assert.equal(a.margin, -1)
  assert.equal(b.margin, .75)
  const delta = change(a, b)
  assert.equal(delta.pass, -1.25)
  assert.equal(delta.carry, -3)
  assert.equal(delta.margin, 1.75)
  assert.equal(delta.benefit + delta.preparation + delta.route, delta.margin)
  assert.equal(delta.carryDirection, true)
  assert.equal(delta.carryLength, true)
  assert.equal(change(b, a).margin, -1.75)
})

test('a missing recipient must never be replaced with a better one', () => {
  const menu = [offer(null, 1), offer('m', 2), offer('n', 4)]
  assert.equal(advantage(menu, 'new'), null)
  assert.equal(advantage(menu.slice(1), 'm'), null)
  assert.equal(advantage(menu.slice(0, 1)), null)
  assert.equal(advantage(menu)?.recipient, 'n')
  assert.equal(advantage(menu, 'm')?.margin, 1)
})
