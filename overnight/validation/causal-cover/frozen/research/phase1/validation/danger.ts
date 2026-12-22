import type { MatchEvent, Point, Runner } from '../../../src/small-match/model.ts'
import { clear, count, gap, inBand, measure, onPitch } from './motion.ts'
import type { Passage } from './passage.ts'

type Claim = Pick<MatchEvent, 'team' | 'player' | 'time'>
export type Loss = { previous: Claim, gain: Claim, stop: number }
export type CoverFrame = { tick: number, ball: Point, players: Pick<Runner, 'id' | 'x' | 'y' | 'team' | 'keeper'>[] }

// As in research/small-match/evaluation/events.ts, only settled events transfer
// control. A deflection interrupts a quiet passage without proving a turnover.
export function timeline(events: MatchEvent[], finalTick: number) {
  const losses: Loss[] = [], quietFrom: number[] = []
  let held: MatchEvent | undefined, last: MatchEvent | undefined, active: Loss | undefined
  let since = Infinity, contactFlips = 0, next = 0
  for (let tick = 0; tick <= finalTick; tick++) {
    while (next < events.length && events[next].time <= tick / 20) {
      const e = events[next++]
      if (e.kind === 'touch' || e.kind === 'strike') {
        if (last && last.team !== e.team) contactFlips++
        last = e
        if (held?.team !== e.team) since = Infinity
      } else if (e.kind === 'control') {
        if (held && held.team !== e.team) {
          if (active) active.stop = e.time
          active = { previous: held, gain: e, stop: Infinity }
          losses.push(active)
          since = e.time
        }
        if (!held || since === Infinity) since = e.time
        held = e
      } else {
        if (active) active.stop = e.time
        active = held = last = undefined
        since = Infinity
      }
    }
    quietFrom.push(since)
  }
  return { losses, quietFrom, contactFlips }
}

// Fix one off-ball runner before the first sample at or after confirmed loss.
// Native frame IDs can start anywhere. Freeze or lag just the track for controls.
// Score physical proximity to the current ball, without reading intent labels.
export function cover(frames: CoverFrame[], { previous, gain, stop }: Loss, delayTicks = 0, hz = 20) {
  const tick = Math.ceil(gain.time * hz - 1e-8), start = tick - frames[0].tick
  const before = frames[start - 1]
  const runner = before.players.filter(p => !p.keeper && p.team === previous.team && p.id !== previous.player)
    .sort((a, b) => gap(a, before.ball) - gap(b, before.ball) || a.id.localeCompare(b.id))[0]
  const initial = gap(runner, before.ball)
  const end = gain.time + 3
  let entered: number | null = null, stationary: number | null = null
  let gainMetres: number | null = null
  if (initial > 5 && initial <= 23) {
    for (let i = start; i < frames.length; i++) {
      const f = frames[i], actor = frames[Math.max(start - 1, i - delayTicks)]
      if (f.tick / hz >= stop || f.tick / hz > end) break
      const p = actor.players.find(q => q.id === runner.id)!
      const actual = gap(p, f.ball), fixed = gap(runner, f.ball)
      if (entered === null && actual <= 5) {
        entered = f.tick
        gainMetres = fixed - actual
      }
      if (fixed <= 5) stationary ??= f.tick
    }
  }
  const status = initial <= 5 ? 'already' : initial > 23 ? 'far' : entered !== null ? 'covered'
    : stop <= end || frames.at(-1)!.tick / hz < end ? 'censored' : 'miss'
  return { previous: previous.player, winner: gain.player, loss: gain.time, tick, runner: runner.id, initial,
    status, entered, gainMetres, seconds: entered === null ? null : entered / hz - gain.time, stationary }
}

export function score({ tracks, outfield, events, frames }: Passage, delayTicks = 0) {
  const { losses, quietFrom, contactFlips } = timeline(events, frames.length - 1)
  const bin = () => ({ windows: 0, turns: 0, reversals: 0 })
  const context = { quiet: bin(), local: bin(), transition: bin(), unsettled: bin() }
  const starts = { windows: 0, returns: 0 }, examples = []
  for (let i = 20; i + 20 < tracks.length; i += 20) {
    const span = tracks.slice(i - 20, i + 21)
    const change = losses.some(e => e.gain.time >= span[0].time && e.gain.time <= span[40].time)
    for (const [j, p] of outfield.entries()) {
      const m = measure(span[0], span[20], span[40], j, 1, 'incoming')
      if (!m?.isolated) continue
      const label = change ? 'transition' : !span.every(f => f.live && f.ball && onPitch(f.ball) && clear(f, j)) ? 'local'
        : quietFrom[i + 20] <= span[0].time ? 'quiet' : 'unsettled'
      const returns = label === 'quiet' && m.second >= 1 && m.angle >= 135
      if (label === 'quiet') starts.windows++
      if (returns) starts.returns++
      if (returns || (inBand(m.second) && m.angle >= 60)) {
        examples.push({ player: p.id, tick: i, label, angle: m.angle, second: m.second, returns })
      }
      if (!inBand(m.second)) continue
      const b = context[label]
      b.windows++
      if (m.angle >= 60) b.turns++
      if (m.angle >= 135) b.reversals++
    }
  }
  return { audit: count(tracks, 20, 20), context, starts, contactFlips,
    responses: losses.map(loss => cover(frames, loss, delayTicks)), examples }
}
