import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../src/types.ts'
import type { Team } from '../../../../src/small-match/model.ts'
import { epsilon, possessions, sides } from '../../../small-match/evaluation/events.ts'
import { stopped, type Event } from '../release-time/timing.ts'

export const limit = 3
export const follow = 2
export type Step = { tick: number, events: Event[], request: boolean }

export function incoming(prefix: Event[], player: string, team: Team) {
  for (let i = prefix.length - 1; i >= 0; i--) {
    const e = prefix[i]
    if (stopped(e)) break
    if (e.kind === 'control') continue
    if (e.player === player) return 'self'
    if (e.team !== team) return 'opponent'
    return e.kind === 'strike' && e.action === 'pass' ? 'teammatePass' : 'otherTeammate'
  }
  return 'unknown'
}

function receiver(steps: Step[], strike: Event) {
  const teams = sides(), track = possessions(teams)
  let seen = false
  for (const step of steps) for (const e of step.events) {
    if (e === strike) seen = true
    if (!seen) continue
    if (e.time > strike.time + follow + epsilon || (e !== strike && e.kind === 'strike')) return null
    const kind = e.kind
    if (kind !== 'control' && kind !== 'strike' && kind !== 'touch') return null
    track({ ...e, kind }, false)
    if (kind === 'control') return teams[strike.team].direct ? e.player! : null
  }
  return null
}

type Stop = 'pass' | 'other' | 'whistle' | 'shared' | 'differentKick' | 'timeout'

export function response(player: string, start: number, steps: Step[]) {
  let contact: number | null = null, request: number | null = null
  const result = (stop: Stop, pass?: Event) => ({
    stop, contact, request, strike: pass ? pass.time - start / TICK_HZ : null,
    direct: pass ? receiver(steps, pass) : null,
  })
  for (const { tick, events, request: powered } of steps) {
    // Events delivered with the trigger precede the decision. At the
    // far end, an impulse on the deadline can arrive one batch later.
    if (tick <= start) continue
    if (tick > start + limit * TICK_HZ + 1) break
    for (let i = 0; i < events.length;) {
      const time = events[i].time - start / TICK_HZ
      assert(time >= -epsilon)
      if (time > limit + epsilon) return result('timeout')
      let end = i + 1
      while (end < events.length && Math.abs(events[end].time - events[i].time) <= epsilon) end++
      const group = events.slice(i, end)
      i = end
      const own = group.filter(e => e.player === player && (e.kind === 'touch' || e.kind === 'strike'))
      if (own.length) contact ??= Math.max(0, time)
      if (group.some(stopped)) return result('whistle')
      if (group.some(e => e.player !== player))
        return result(own.length ? 'shared' : 'other')
      const kick = own.find(e => e.kind === 'strike')
      if (kick) return kick.action === 'pass' ? result('pass', kick) : result('differentKick')
    }
    const elapsed = (tick - start) / TICK_HZ
    if (powered && elapsed <= limit) request ??= elapsed
  }
  return result('timeout')
}
