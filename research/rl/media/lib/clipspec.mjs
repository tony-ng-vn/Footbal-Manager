// Turn one or two replays into the drawing page's clip spec. Used by the
// clip CLI and by render-all, so both make identical pictures.
import { slim, span } from './io.mjs'

// First tick at which two recordings of one seed stop being the same match.
// `exact` is any numeric difference; `visible` is half a metre, which is
// where a viewer can see it. `player` is who moved apart most (-1: the ball).
//
// Frames are matched by match tick. A recording that starts after kickoff
// cannot say when two matches split if they already differ in its first
// frame: that is reported as `before`, the time the recordings start, and
// never as a split time.
export function divergence(a, b, threshold = .5) {
  const hz = a.meta.hz, sa = span(a), sb = span(b)
  const first = Math.max(sa.tick0, sb.tick0), last = Math.min(sa.tick0 + a.frames.length, sb.tick0 + b.frames.length) - 1
  let exact, early
  for (let tick = first; tick <= last; tick++) {
    const A = a.frames[tick - sa.tick0], B = b.frames[tick - sb.tick0]
    let worst = Math.hypot(A.ball.x - B.ball.x, A.ball.y - B.ball.y), player = -1
    for (let k = 0; k < A.players.length; k++) {
      const d = Math.hypot(A.players[k].x - B.players[k].x, A.players[k].y - B.players[k].y)
      if (d > worst) { worst = d; player = k }
    }
    const t = tick / hz
    if (tick === first && first > 0 && worst > threshold) return { before: t, exact: undefined, visible: undefined, player }
    // A late recording that starts a little apart has no known split time either.
    if (tick === first && first > 0 && worst > 1e-9) early = true
    if (exact === undefined && !early && worst > 1e-9) exact = t
    if (worst > threshold) return { exact, visible: t, player, early }
  }
  return { exact, visible: undefined, player: undefined, early }
}

const said = label => /learn|rl\b|ppo|policy|trained|evolved|stand-in/i.test(label ?? '') ? 'learned'
  : /hand|rule|script|baseline/i.test(label ?? '') ? 'hand' : undefined
export const roleOf = label => said(label) ?? 'neutral'
// A side may state its role: "learned" is drawn pink, "reference" grey.
function stated(role) {
  if (role === undefined) return undefined
  const known = { learned: 'learned', candidate: 'learned', reference: 'hand', hand: 'hand', baseline: 'hand', neutral: 'neutral' }[String(role).toLowerCase()]
  if (!known) throw new RangeError(`Unknown side role "${role}": use learned, reference or neutral.`)
  return known
}
const opposite = role => role === 'learned' ? 'hand' : role === 'hand' ? 'learned' : 'neutral'
// Without a stated role, a comparison draws its left side as the reference
// and its right side as the candidate, unless the labels say the reverse.
function roles(labels, compare, given = []) {
  const set = given.map(stated)
  if (!compare) return [set[0] ?? said(labels[0]) ?? 'neutral']
  if (set[0] || set[1]) return [set[0] ?? opposite(set[1]), set[1] ?? opposite(set[0])]
  return said(labels[0]) === 'learned' && said(labels[1]) !== 'learned' ? ['learned', 'hand'] : ['hand', 'learned']
}

// Without a requested window: a recording that was cut to a window is shown
// whole. A full match shows the build-up to its first goal, else its opening.
export function autoWindow(replay, seconds = 10) {
  const { start, end } = span(replay)
  if (replay.meta.from !== undefined || start > 0) return { from: start, to: end }
  const goal = replay.events.find(e => e.kind === 'goal')
  if (goal) return { from: Math.max(start, goal.time - seconds + 2), to: Math.min(end, goal.time + 1.6) }
  return { from: start, to: Math.min(end, start + seconds) }
}

// Slow the last strike into each goal, measured from the recording.
export function goalSlowmo(replays, from, to, rate = .4) {
  const ranges = []
  for (const r of replays) for (const g of r.events.filter(e => e.kind === 'goal' && e.time > from && e.time < to)) {
    const strike = r.events.findLast(e => e.kind === 'strike' && e.time < g.time && e.time > g.time - 2.5)
    ranges.push({ from: Math.max(from, (strike?.time ?? g.time - .8) - .25), to: g.time, rate })
  }
  ranges.sort((a, b) => a.from - b.from)
  return ranges.filter((r, i) => i === 0 || r.from >= ranges[i - 1].to)
}

export function clipSpec({ left, right, width, height, fps = 30, from, to, slowmo, focus = [], title, caption,
  leftLabel, rightLabel, leftRole, rightRole, gaze = 'focus', ghost = false, zoom, goalHold, splitHold, lead, tail, sample }) {
  const replays = right ? [left, right] : [left]
  if (right && (left.seed !== right.seed || left.meta.env !== right.meta.env))
    throw new Error(`A comparison needs two recordings of one seed and environment (got ${left.meta.env} ${left.seed} and ${right.meta.env} ${right.seed}).`)
  const window = autoWindow(right ?? left)
  from ??= window.from
  to ??= window.to
  // Never draw outside what both recordings hold.
  const start = Math.max(...replays.map(r => span(r).start)), end = Math.min(...replays.map(r => span(r).end))
  from = Math.max(from, start)
  to = Math.min(to, end)
  if (!(to > from)) throw new RangeError(`Empty clip window ${from}..${to} (the recordings hold ${start}..${end} s).`)
  const ranges = slowmo === 'goals' ? goalSlowmo(replays, from, to) : slowmo ?? []
  // The recorder may leave the side label, caption and focus in the file.
  const labels = [leftLabel ?? left.meta.label ?? (right ? 'Hand-written' : undefined), rightLabel ?? right?.meta.label ?? 'Learned']
  caption ??= (right ?? left).meta.caption
  if (!focus.length) focus = (right ?? left).meta.focus ?? []
  const unknown = focus.filter(id => !left.frames[0].players.some(p => p.id === id))
  if (unknown.length) throw new RangeError('No such player to focus: ' + unknown.join(', '))
  return {
    kind: 'clip', width, height, fps, title, caption, seed: left.seed, from, to, slowmo: ranges, focus, gaze, ghost, zoom,
    goalHold, splitHold, lead, tail,
    sample: sample || replays.some(r => r.meta.sample) || undefined,
    divergence: right ? divergence(left, right) : undefined,
    panels: replays.map((r, i) => ({ label: labels[i], role: roles(labels, !!right, [leftRole, rightRole])[i], replay: slim(r, from, to) })),
  }
}
