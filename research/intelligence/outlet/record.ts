import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Belief, Intent, Replay, Runner } from '../../../src/small-match/model.ts'
import { makeSensor } from '../../../src/small-match/perception/sight.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { distance, epsilon, finite, possessions, sides } from '../../small-match/evaluation/events.ts'
import { qualify, range, trace } from './outlet.ts'

// The published minute uses body-facing vision, fixed rosters and one period.
export type Recording = Replay & {
  hz: number
  config: { seed: number, halfSeconds: number, teams: { roster: { number: number, peripheral: number }[] }[] }
}

// Audit actual distance independently of our eligibility filter. A strike
// during an existing swing can still send the ball a long way.
function flights({ frames, events }: Recording) {
  const rows = []
  for (const [i, strike] of events.entries()) {
    if (strike.kind !== 'strike' || strike.action !== 'pass') continue
    const touch = events[i + 1]
    if (touch?.kind !== 'touch') continue
    const travelMetres = distance(strike.position, touch.position)
    if (travelMetres <= range) continue
    const teams = sides(), track = possessions(teams)
    const restart = frames[Math.floor(strike.time * TICK_HZ + epsilon)].restart?.kind
    track(strike, !!restart)
    for (const event of events.slice(i + 1)) {
      track(event, false)
      if (event.kind !== 'touch') break
    }
    rows.push({ strike, restart, touch, travelMetres, direct: teams[strike.team].direct > 0 })
  }
  return rows
}

export function audit(replay: Recording, observe?: (view: Belief, plan: Intent) => void) {
  const { seed, frames, events, config, hz } = replay
  const end = (frames.length - 1) / hz
  if (hz !== TICK_HZ || seed !== config.seed || !frames.length || !(end <= config.halfSeconds))
    throw Error('Expected an uninterrupted opening at the engine tick rate')
  const observers = new Map(frames[0].players.map(({ id, team, number }) => {
    const profiles = config.teams[team].roster.filter(p => p.number === number)
    if (profiles.length !== 1 || !Number.isFinite(profiles[0].peripheral)) throw Error('Missing or ambiguous profile')
    return [id, { team, number, see: makeSensor(undefined, profiles[0].peripheral), requesting: false }]
  }))
  for (const [i, e] of events.entries()) {
    if (!finite(e.position) || !Number.isFinite(e.time) || !(e.time >= (events[i - 1]?.time ?? 0) && e.time <= end + epsilon))
      throw Error('Invalid event or time order')
    if (e.kind === 'touch' || e.kind === 'strike' || e.kind === 'control') {
      const actor = e.player && observers.get(e.player)
      if (!actor || actor.team !== e.team) throw Error('Unknown or misattributed event actor')
    }
  }
  const requests = []
  let fresh = 0, qualifyingFrames = 0
  for (const [tick, { tick: t, players, intents, ball, boots, restart }] of frames.entries()) {
    if (t !== tick || !finite(ball) || boots.length !== players.length || intents.length !== players.length)
      throw Error('Invalid tick or frame')
    if (players.length !== observers.size || new Set(players.map(p => p.id)).size !== observers.size)
      throw Error('Missing or duplicate player identity')
    const runners: Runner[] = players
    for (const [i, self] of runners.entries()) {
      const observer = observers.get(self.id)
      if (!observer || observer.team !== self.team || observer.number !== self.number)
        throw Error('Changed player identity')
      // The sensor estimates motion from sightings. No true velocity or
      // contact memory is needed for distance, pressure or sighting ages.
      const view = observer.see({ tick, self, others: runners.filter(p => p !== self),
        ball: { x: ball.x, y: ball.y, vx: 0, vy: 0 }, restart, justTouched: false })
      const plan = intents[i]
      observe?.(view, plan)
      const start = !observer.requesting && boots[i].swing === 0
      observer.requesting = plan.swing > 0
      if (restart || !observer.requesting || plan.action !== 'pass') continue
      if (start) fresh++
      const offer = qualify(view, plan)
      if (!offer) continue
      qualifyingFrames++
      if (!start) continue
      const rivals = view.others.filter(p => p.team !== self.team && distance(p, view.ball!) < 3)
        .map(p => ({ id: p.id, metres: distance(p, view.ball!), age: p.age }))
      const outcome = trace({ view, plan }, events, end)
      // Keep the recorded explanation for inspection after scoring. At an
      // exact tick boundary omit any new decision made after the contact.
      const until = outcome.strike ? Math.ceil(outcome.strike.time * hz - epsilon) : tick + 1
      const explanations = frames.slice(tick, Math.max(tick + 1, until)).map(f => {
        const i = f.players.findIndex(p => p.id === self.id)
        return { tick: f.tick, reason: f.intents[i].reason }
      })
      requests.push({ tick, time: tick / hz, player: self.id, ...offer, rivals, swing: plan.swing,
        ...outcome, explanations })
    }
  }
  return { seed, end, fresh, qualifyingFrames, requests, flights: flights(replay) }
}

if (import.meta.main) {
  const path = process.argv[2]
  if (!path) throw Error('Supply a gzipped opening recording')
  const data = gunzipSync(readFileSync(path), { maxOutputLength: 64 * 1024 ** 2 })
  console.log(JSON.stringify(audit(JSON.parse(data.toString())), null, 2))
}
