import assert from 'node:assert/strict'
import { highest, type Bid } from './measure.ts'

// Keep a named outlet fixed when explaining a switch. A missing outlet has
// no price. The best remaining pass can be a different physical action.
export function advantage(list: Bid[], recipient?: string) {
  const carries = list.filter(b => b.kick.action === 'carry')
  const carry = highest(carries)
  const pass = highest(list.filter(b => b.receiver !== null && (!recipient || b.receiver === recipient)))
  if (!pass || !carry) return null
  return {
    recipient: pass.receiver!, pass, carry, direction: carries.indexOf(carry),
    margin: pass.utility - carry.utility,
  }
}

type Margin = NonNullable<ReturnType<typeof advantage>>
export function change(a: Margin, b: Margin) {
  assert.equal(a.recipient, b.recipient)
  assert.deepEqual(a.pass.kick, b.pass.kick)
  assert.equal(a.pass.delay, b.pass.delay)
  const pass = b.pass.utility - a.pass.utility
  const carry = b.carry.utility - a.carry.utility
  const margin = b.margin - a.margin
  const benefit = (b.pass.benefit - a.pass.benefit) - (b.carry.benefit - a.carry.benefit)
  const preparation = (b.carry.cost - a.carry.cost) - (b.pass.cost - a.pass.cost)
  const route = 5 * ((b.carry.risk - a.carry.risk) - (b.pass.risk - a.pass.risk))
  assert(Math.abs(margin - (pass - carry)) < 1e-10)
  assert(Math.abs(margin - (benefit + preparation + route)) < 1e-10)
  return { pass, carry, margin, benefit, preparation, route,
    carryDirection: a.direction !== b.direction,
    carryLength: a.carry.kick.swing !== b.carry.kick.swing }
}
