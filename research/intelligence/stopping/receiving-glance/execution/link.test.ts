import assert from 'node:assert/strict'
import test from 'node:test'
import type { Step } from '../outcome.ts'
import { followKick, type Command, type Choice } from './link.ts'
import { credit, summarize } from './summary.ts'

const player = 'home-6'
const pass = (tick: number): Choice => ({ tick, action: 'pass', receiver: 'home-9',
  aim: { x: 3, y: 0 }, swing: 8, candidates: ['home-9'] })
function command(tick: number, origin: number | null, swing = 8): Command {
  return { tick, origin, swing, action: swing ? 'pass' : 'chase', boot: 0, recovering: false }
}
const receive: Command = { ...command(20, null, 0), action: 'receive' }
const strike = (tick: number): Step => ({ tick, request: false,
  events: [{ time: (tick - 1) / 20, kind: 'strike', action: 'pass', player, team: 0, position: { x: 0, y: 0 } }] })

test('a new choice for the same teammate replaces the first, even with identical aim and no gap', () => {
  const result = followKick(player, 20, [strike(23)],
    [receive, command(21, 21), command(22, 22), command(23, 23)], [pass(21), pass(22), pass(23)])
  assert.deepEqual(result.choices.map(c => c.tick), [21, 22])
  assert.deepEqual(result.requests.map(r => r.origin), [21, 22])
  assert.equal(result.impact?.command, 22)
  assert.equal(result.impact?.origin, 22)
  assert.equal(result.impact?.previousPower, true)
  assert.equal(result.impact?.firstChoice, false)
  assert.equal(credit(result), 'reselected')
})

test('a request can resume after a pause with residual boot speed', () => {
  const restart = { ...command(23, 21), boot: 1.5 }
  const result = followKick(player, 20, [strike(24)],
    [receive, command(21, 21), command(22, 21, 0), restart], [pass(21)])
  assert.equal(result.impact?.firstChoice, true)
  assert.equal(result.impact?.run, 23)
  assert.equal(result.impact?.gap, true)
  assert.equal(result.impact?.bootAtStart, 1.5)
  assert.equal(result.impact?.previousPower, false)
  assert.equal(credit(result), 'first')
})

test('an intervention closes the opportunity before the new decision and a later strike', () => {
  const shared = strike(22)
  shared.events.push({ ...shared.events[0], player: 'away-9', team: 1, kind: 'touch' })
  const result = followKick(player, 20, [shared, strike(23)],
    [receive, command(21, 21), command(22, 22)], [pass(21), pass(22)])
  assert.equal(result.stop, 'shared')
  assert.equal(result.impact, null)
  assert.equal(result.choices.length, 1)
  assert.equal(result.requests.length, 1)
})

test('a strike after a cancelled request stays separate from execution of the first choice', () => {
  const contact = strike(23)
  contact.events[0].action = 'chase'
  const off = { ...command(22, null, 0), boot: 2 }
  const result = followKick(player, 20, [contact], [receive, command(21, 21), off], [pass(21)])
  assert.equal(result.stop, 'differentKick')
  assert.equal(result.impact?.powered, false)
  assert.equal(result.impact?.run, null)
  assert.equal(result.impact?.firstChoice, false)
  assert.equal(result.impact?.bootAtStart, 2)
  assert.equal(result.impact?.previousPower, true)
  assert.equal(credit(result), 'windDown')
})

test('an earlier pass request for a different target remains visible across a pause', () => {
  const other = { ...pass(23), receiver: 'home-7', candidates: ['home-7'] }
  const arm = followKick(player, 20, [strike(24)],
    [receive, command(21, 21), command(22, null, 0), command(23, 23)], [pass(21), other])
  assert.equal(credit(arm), 'differentTarget')
  const stop = strike(21)
  stop.events[0].player = 'away-7'
  const empty = followKick(player, 20, [stop], [receive], [])
  const [group] = summarize([{ seed: 1, team: 0, press: .64, tick: 20, player,
    first: null, parent: empty, glance: arm }], [1])
  assert.equal(group.times.noChoice, 1)
  assert.equal(group.matched.cases, 0)
  assert.deepEqual(group.glance.passes, { chosen: 1, requested: 1, struck: 0 })
  assert.deepEqual(group.glance.passWarnings, { changedPass: 1, gap: 0, previousPower: 0, earlierPower: 1,
    movingBoot: 0, recovering: 0 })
})

test('include the last request and a strike delivered one tick after the deadline', () => {
  const commands = [receive, ...Array.from({ length: 59 }, (_, i) => command(21 + i, null, 0)), command(80, 80)]
  const edge = followKick(player, 20, [strike(81)], commands, [pass(80)])
  assert.equal(edge.impact?.command, 80)
  assert.equal(edge.impact?.firstChoice, true)
  const later = strike(81)
  later.events[0].time += .001
  assert.equal(followKick(player, 20, [later], commands, [pass(80)]).stop, 'timeout')
})
