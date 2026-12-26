import assert from 'node:assert/strict'
import test from 'node:test'
import { steering, summarize, verifyClears } from './stability-report.mjs'

test('link consecutive carries through own control, break on outside contact and track fresh plans', () => {
  const trace = [], events = []
  function carry(tick, start, x) {
    const player = 'away-9', action = 'carry'
    if (tick === start) trace.push({ kind: 'plan', tick, player, action })
    trace.push({ kind: 'command', tick, start, player, action })
    events.push({ kind: 'strike', decisionTick: tick, team: 1, player, action, position: { x } })
  }
  carry(1, 1, 20)
  events.push({ kind: 'control', player: 'away-9' })
  trace.push({ kind: 'check', player: 'away-9', start: 1, tick: 4, reset: false, travel: .8, error: .1 })
  carry(5, 1, 21)
  carry(10, 10, 17)
  events.push({ kind: 'touch', player: 'home-7' })
  carry(16, 16, 19)
  const r = summarize({ trace, events })
  assert.equal(r.keptBetweenNoGain, 1)
  assert.deepEqual([r.carries, r.chains, r.longest, r.repeats, r.noGain, r.reused, r.reusedNoGain],
    [4, 1, 3, 2, 1, 1, 1])
})

test('a defender deflection spoils clean delivery but a later turnover does not undo first team play', () => {
  const pass = { player: 'a', team: 0, action: 'pass', tick: 5, target: 'b' }
  const trace = [{ ...pass, kind: 'plan' }, { ...pass, start: 5, kind: 'command' }]
  const events = [{ ...pass, kind: 'strike', decisionTick: 5, time: .26 },
    { kind: 'touch', player: 'c', team: 1, time: .4 },
    { kind: 'strike', player: 'b', team: 0, time: .7 },
    { kind: 'control', player: 'c', team: 1, time: .9 }]
  const r = summarize({ trace, events })
  assert.deepEqual([r.passPlansStruck, r.passes, r.otherTeamPlay, r.clean, r.opponent], [1, 1, 1, 0, 0])
})

test('an expected roll reset may retire a spent pass or reselect its target', () => {
  const plan = { kind: 'plan', player: 'a', action: 'pass', target: 'b' }
  const check = { ...plan, kind: 'check', travel: .9, error: .1, reset: true }
  const trace = [{ ...plan, tick: 1 }, { ...plan, kind: 'command', start: 1, tick: 2 },
    { ...check, tick: 3, start: 1 }, { ...plan, tick: 3 },
    { ...check, tick: 8, start: 3 }, { ...plan, tick: 8 }]
  const events = [{ ...plan, kind: 'strike', decisionTick: 2, time: .11 }]
  const r = summarize({ trace, events })
  assert.deepEqual([r.passTravel, r.postStrikePassTravel, r.travelSameTarget], [2, 1, 1])
})

test('only the requested powered contact can retire the plan on the following tick', () => {
  const plan = { player: 'a', start: 1, action: 'carry' }
  const command = { ...plan, kind: 'command', swing: 3, tick: 6 }
  const clear = { ...plan, kind: 'clear', tick: 7 }
  const events = [{ player: 'a', kind: 'strike', decisionTick: 6, action: 'carry' }]
  const trace = [command, clear]
  assert.equal(verifyClears({ trace, events }), 1)
  assert.throws(() => verifyClears({ trace, events: [{ ...events[0], kind: 'touch' }] }))
  assert.throws(() => verifyClears({ trace: [command], events }))
  assert.throws(() => verifyClears({ trace: [command, { ...clear, tick: 8 }], events }))
})

test('own deflection preserves a carry sequence but does not count as recovery', () => {
  const plan = { player: 'a', action: 'carry', tick: 3 }
  const trace = [{ ...plan, kind: 'plan' }, { ...plan, kind: 'command', start: 3 }]
  const events = [{ ...plan, kind: 'strike', team: 0, decisionTick: 3, time: .16 },
    { player: 'a', kind: 'touch', time: .23 },
    { player: 'b', team: 1, kind: 'control', time: .8 }]
  const r = summarize({ trace, events }, true)
  assert.deepEqual([r.afterCarry_opponent, r.afterCarry_self], [1, 0])
})

test('several steering ticks can follow one carry and a later deflection', () => {
  const steer = { kind: 'steer', player: 'a', rule: 'pursue' }
  const events = [{ player: 'a', kind: 'strike', decisionTick: 6, action: 'carry' },
    { player: 'a', kind: 'touch', decisionTick: 9 }]
  const trace = [{ ...steer, rule: 'coast', tick: 7 }, ...[8, 9, 10].map(tick => ({ ...steer, tick }))]
  assert.deepEqual(steering({ trace, events }),
    { coast: 1, pursue: 3, coastAfterCarry: 1, pursueAfterCarry: 2, affectedCarries: 1 })
})
