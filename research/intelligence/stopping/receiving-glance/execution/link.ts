import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Intent } from '../../../../../src/small-match/model.ts'
import { limit, response, type Step } from '../outcome.ts'
import type { Pick } from '../windows/timeline.ts'

export type Choice = Pick & { tick: number }
export type Command = {
  tick: number, origin: number | null, action: Intent['action'], swing: number, boot: number, recovering: boolean
}

// The engine delivers the previous physical interval before the new
// decision, including contacts exactly on either edge of that interval.
export function followKick(player: string, start: number, steps: Step[], commands: Command[], picked: Choice[]) {
  const { stop } = response(player, start, steps)
  const terminal = steps.find(s => s.events.length && response(player, start, [s]).stop !== 'timeout')
  const deadline = start + limit * TICK_HZ
  const last = terminal ? terminal.tick - 1 : deadline
  assert(last >= start && last <= deadline)
  const active = commands.filter(c => c.tick <= last)
  assert.equal(active.length, last - start + 1)
  active.forEach((c, i) => assert.equal(c.tick, start + i))
  assert.equal(active[0].action, 'receive')
  const choices = picked.filter(c => c.tick > start && c.tick <= last)
  const requests = active.filter(c => c.swing > 0)
  for (const request of requests) {
    assert(request.origin !== null && request.origin <= request.tick)
    if (request.origin <= start) continue
    const choice = choices.find(c => c.tick === request.origin)
    assert(choice && choice.action === request.action && choice.swing === request.swing)
  }
  const record = { stop, last, choices, requests }
  if (stop !== 'pass' && stop !== 'differentKick') return { ...record, impact: null }

  const event = terminal?.events.find(e => e.kind === 'strike' && e.player === player)
  const command = active.at(-1)!
  assert(event && event.action === command.action)
  const { origin, swing } = command
  // An event label alone cannot prove a positive request. A previous
  // swing may still be winding down, even after an intention has changed.
  const powered = swing > 0 && origin !== null
  let from = active.length - 1
  while (powered && from && active[from - 1].origin === origin && active[from - 1].swing > 0) from--
  const first = active[from]
  const impact = {
    time: event.time, action: event.action, command: last, origin, powered,
    firstChoice: powered && choices[0]?.tick === origin,
    run: powered ? first.tick : null,
    gap: powered && requests.some(c => c.origin === origin && c.tick < first.tick),
    bootAtStart: first.boot, recovering: first.recovering,
    previousPower: from > 0 && active[from - 1].swing > 0,
  }
  return { ...record, impact }
}

export type Arm = ReturnType<typeof followKick>
