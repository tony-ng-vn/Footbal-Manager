import assert from 'node:assert/strict'
import test from 'node:test'
import { summarize } from './stability-report.mjs'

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
  carry(5, 1, 21)
  carry(10, 10, 17)
  events.push({ kind: 'touch', player: 'home-7' })
  carry(16, 16, 19)
  const r = summarize({ trace, events })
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
