import { TICK_HZ as hz } from '../../../src/types.ts'
import type { MatchEvent, Point } from '../../../src/small-match/model.ts'
import { distance, impulse, type Passage } from '../integration/passage.ts'
import type { Lab, Recording } from './record.ts'

export const timeAt = (event: MatchEvent) => event.time * hz
export const shirt = (id: string) => (id.startsWith('home-') ? 'Blue ' : 'Red ') + id.split('-')[1]
export const clock = (at: number) => (at / hz).toFixed(4) + ' s'
export const verb = (e: MatchEvent) => e.kind === 'strike' ? e.action === 'shoot' ? 'shot'
  : e.action === 'pass' ? 'pass' : 'strike' : e.kind

type Sighting = {
  kind: 'unknown' | 'announced' | 'last' | 'seen'
  age?: number, sourceTick?: number, point?: Point
}

// Stale belief.ball is already a projected roll. Go back to this observer's
// fresh sample. A referee's restart spot is never an optical observation.
export function sightAt(r: Recording, tick: number, i: number): Sighting {
  const b = r.frames[tick].beliefs[i].ball
  if (!b) return { kind: 'unknown' }
  const sourceTick = tick - Math.round(b.age * hz)
  const source = r.frames[sourceTick]?.beliefs[i]
  if (sourceTick > tick || !source || source.ball?.age !== 0) return { kind: 'unknown' }
  if (source.announced) return { kind:'announced', age:b.age, sourceTick }
  const { x, y } = source.ball
  return { kind:b.age ? 'last' : 'seen', age:b.age, sourceTick, point:{ x, y } }
}

// The clock of the drawing and the clock of the request are different.
// Selecting a precise impact resolves a boundary or tie by event ordinal.
export function cueAt(r: Recording, id: string, at: number, selected?: number) {
  if (!Number.isFinite(at) || at < 0 || at > r.end) throw new RangeError('Invalid replay time')
  const e = selected === undefined ? undefined : r.events[selected]
  if (selected !== undefined && (!e || timeAt(e) !== at)) throw new RangeError('Event and clock disagree')
  const tick = e && impulse(e) ? e.decisionTick : Math.floor(at)
  const i = r.roster.findIndex(p => p.id === id)
  if (i < 0) throw new RangeError('Unknown player')
  const frame = r.frames[tick], eyes = frame.beliefs[i], me = eyes.self
  const opponents = frame.players.filter(p => p.team !== me.team)
  const nearest = opponents.reduce((p, q) => distance(q, me) < distance(p, me) ? q : p)
  const latest = selected ?? r.events.findLastIndex(event => timeAt(event) <= at)
  return { tick, request:r.requests[tick][i], gaze:eyes.gaze, self:me, sight:sightAt(r,tick,i),
    nearest:{ id:nearest.id, gap:distance(nearest, me), visible:eyes.visibleRivals.includes(nearest.number) },
    latest, next:latest + 1 < r.events.length ? latest + 1 : undefined }
}

export type Mark = { label: string, at: number, event?: number }
export type Chapter = {
  player: string, title: string, start: number, end: number, marks: Mark[], focus: Mark,
  passage?: Passage, miss?: Lab['misses'][number]
}

export function chapters(lab: Lab): Chapter[] {
  const { replay:r, plays, misses } = lab
  const mark = (label: string, event: MatchEvent): Mark =>
    ({ label, at:timeAt(event), event:r.events.indexOf(event) })
  const chapters: Chapter[] = []
  for (const play of plays) {
    const { player, pass, contact, loss, strike, control, other, support } = play
    const start = Math.max(0, Math.min(contact.decisionTick - 3 * hz, pass.decisionTick))
    const focus = mark('First touch',contact)
    const marks: Mark[] = [mark('Pass in',pass), focus]
    if (support !== undefined && support >= start) marks.unshift({ label:'Support', at:support })
    if (control) marks.push(mark('Control',control))
    if (strike) marks.push(mark(strike.action === 'pass' ? 'Pass out' : 'Strike',strike))
    if (other) marks.push(mark(other.team === contact.team ? 'Next touch' : 'Challenge',other))
    const title = loss ? 'Loss after touch' : strike?.action === 'pass' ? 'Plays on' : 'Reception'
    chapters.push({ player, title, start, end:play.endTick, focus, passage:play, marks:marks.sort((a,b)=>a.at-b.at) })
  }
  // Prefer a completed pass and the very recipient who loses it, when they
  // exist. The two labels come from recorded events, never a seed or a script.
  const working = chapters.find(c => c.passage?.pressure && c.passage.strike?.action === 'pass' &&
    c.passage.other?.team === c.passage.contact.team && c.passage.other.time > c.passage.strike.time)
  const loss = chapters.find(c => c.passage?.loss && c.passage.contact === working?.passage?.other)
    ?? chapters.find(c => c.passage?.loss)
  const rank = (c: Chapter) => c === working ? 0 : c === loss ? 1 : 2
  chapters.sort((a,b) => rank(a) - rank(b) || a.focus.at - b.focus.at)
  for (const miss of misses) {
    const { player, start, end } = miss
    const focus = { label:'Last request', at:end }
    const marks: Mark[] = [{ label:'Request', at:start },focus,{ label:'After', at:end+1 }]
    const finish = Math.min(r.end, end + hz)
    const after = r.events.find(e => impulse(e) && e.player === player && e.decisionTick > end && timeAt(e) <= finish)
    if (after) marks.push(mark('Later ' + verb(after),after))
    chapters.push({ title:'No contact', player, miss, start:Math.max(0,start-hz), end:finish, focus, marks })
  }
  return chapters
}
