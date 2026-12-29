import { lane, propose } from './geometry.mjs'
import { HZ, canInspect, dist, find, fmt, sight, playerName as name } from './archive.mjs'

export const scenes = [
  {
    id: 'pressure',
    title: 'The run beside City 6',
    start: 250,
    focus: 336,
    end: 398,
    player: 'home-8',
    target: 'away-10',
    passer: 'home-6',
  },
  {
    id: 'sighting',
    title: 'Could City 6 see the run?',
    start: 284,
    focus: 332,
    end: 360,
    player: 'home-6',
    target: 'home-8',
    passer: 'home-6',
  },
  {
    id: 'turn',
    title: 'When City 8 changes his run',
    start: 250,
    focus: 280,
    end: 316,
    player: 'home-8',
    target: 'home-6',
  },
]
export function sighting(data, t, id, target) {
  const q = sight(data, t, id, target),
    a = name(id),
    b = name(target)
  const sample = fmt(q.anchor)
  const headline = {
    now: b + ' is in ' + a + "'s record",
    recorded: 'Back to the sighting',
    'past-only': 'No current track',
    'age-only': 'Only an age was saved',
    none: 'No stored sighting',
    unavailable: 'Incomplete player record',
  }[q.kind]
  let text
  if (q.kind === 'unavailable') text = 'I cannot verify a sighting from this part of the recording.'
  if (q.kind === 'now')
    text =
      'At ' +
      sample +
      ', ' +
      b +
      ' is in ' +
      a +
      "'s fresh observations. That does not establish what he decided to do."
  if (q.kind === 'recorded')
    text =
      'At ' +
      sample +
      ', the record of ' +
      b +
      ' was ' +
      q.age.toFixed(2) +
      ' s old. Here is the matching observation at ' +
      fmt(q.observed) +
      '.'
  if (q.kind === 'past-only')
    text =
      'At ' +
      sample +
      ', ' +
      a +
      ' has no track of ' +
      b +
      '. We can verify an earlier sighting at ' +
      fmt(q.observed) +
      '. A later look may be missing.'
  if (q.kind === 'age-only')
    text =
      'At ' +
      sample +
      ', the track is ' +
      q.age.toFixed(2) +
      ' s old. No matching observation was saved, so the camera stays here.'
  if (q.kind === 'none')
    text =
      'No recent observation of ' +
      b +
      ' by ' +
      a +
      ' was saved in the last eight seconds through ' +
      sample +
      '. A look between samples is possible.'
  return {
    source: 'Player record / ' + sample,
    headline,
    text,
    jump: q.kind === 'recorded' ? q.observed : null,
    earlier: q.kind === 'past-only' ? q.observed : null,
    kind: q.kind,
  }
}

// Find the recent high point in separation before the marker arrived.
// A changing distance alone does not establish loss of a passing lane.
export function pressure(data, t, id, target) {
  const tick = Math.floor(t),
    { archive } = data
  const now = archive.frame(tick),
    p = find(now, id)
  const candidates = now.players.filter((o) => o.team !== p.team).sort((a, b) => dist(p, a) - dist(p, b))
  const other = candidates.find((o) => o.id === target) ?? candidates[0]
  const series = []
  for (let k = Math.max(0, tick - 3 * HZ); k <= tick; k++) {
    const f = archive.frame(k)
    series.push({ k, gap: dist(find(f, id), find(f, other.id)) })
  }
  const last = series.at(-1),
    a = name(id),
    b = name(other.id)
  const peak = series.reduce((out, q) => (q.gap >= out.gap ? q : out))
  const source = 'Pitch distance / ' + fmt(tick)
  if (last.gap > 4 || peak.gap - last.gap < 1.5 || tick - peak.k < 6)
    return {
      source,
      headline: 'No clear squeeze here',
      text:
        b +
        ' is ' +
        last.gap.toFixed(2) +
        ' m from ' +
        a +
        '. This moment alone does not show that he was trapped.',
      other: other.id,
    }
  return {
    source,
    headline: 'Watch ' + b + ' close in',
    text:
      'Look away from the ball. The gap to ' +
      a +
      ' shrinks from ' +
      peak.gap.toFixed(2) +
      ' m to ' +
      last.gap.toFixed(2) +
      ' m. That puts pressure on the player. A pass could still have a clear path.',
    jump: peak.k,
    other: other.id,
  }
}

export function offline(question) {
  const q = question
    .trim()
    .toLowerCase()
    .replace(/[?!.]+$/, '')
  const unknown = { action: 'unknown', player: 'selected', amount: 0 }
  if (/\b(score|result|delete|upload|post|email|change the match|shell|execute)\b/.test(q)) return unknown
  const qtyRe = /(-?\d+(?:\.\d+)?)\s*(m|metres?|meters?|s|sec|seconds?)\b/g
  const values = Array.from(q.matchAll(qtyRe))
  const clean = q.replace(qtyRe, ' ')
  const ids = Array.from(
    clean.matchAll(
      /\b(?:(city|mci|home|liv|liverpool|away|their|opponent|our|opposing|number|no\.?)\s*[-#]?\s*)?#?(\d{1,3})\b/g,
    ),
    (m) => (/^(liv|away|their|opp)/.test(m[1]) ? 'away-' : 'home-') + Number(m[2]),
  )
  if (new Set(ids).size > 1 || values.length > 1 || ids.some((s) => !/^(home|away)-([1-9]|10|11)$/.test(s)))
    return unknown
  const player = ids[0] ?? 'selected'
  const entries = [
    ['undo', /\b(undo|revert)\b/],
    [
      'clear',
      /^(please )?(clear|erase|remove)( (it|that|all|everything|the )?( ?marks?|drawings?|annotations?|arrows?|lines?|the pitch)?)?$/,
    ],
    ['another', /\b(another|elsewhere|similar|else|comparable)\b/],
    ['wider', /\b(wide|wider|touchline|outside|spread out)\b/],
    ['original', /\boriginal\b/],
    [
      'sight',
      /\b(sight|saw|see|sees|seeing|seen|looked|aware|visible|know|spot|spotted|spots|spotting|notice|noticed|notices|noticing|vision|remember)\b/,
    ],
    ['lane', /\b(lane|option|pass|passing|disappear|route|through ball)\b/],
    [
      'explain',
      /\b(why|trap|trapped|explain|pressure|press|squeeze|lost|lose|gave it away|give it away|happened|missed|closing|marked|closed down|squeezed|(?:run|ran|running) out of (?:space|time|options|room))\b/,
    ],
    ['follow', /\b(follow|track|focus|stick with|watch|pick up)\b/],
    ['pause', /\b(freeze|pause|stop(?! (?:going|chasing))|hold it|hold there)\b/],
    ['slower', /\b(slow|slower)\b/],
    ['faster', /\b(fast|faster)\b/],
    ['back', /\b(back|rewind|earlier)\b/],
    ['forward', /\b(forward|ahead)\b/],
    ['save', /^(?:please )?(?:save|bookmark|keep for )\b/],
    ['play', /\b(play|resume|continue)\b/],
  ]
  const action = entries.find(([, re]) => re.test(q))?.[0] ?? (asksAboutRun(q) ? 'explain' : null)
  if (!action) return unknown
  if (
    values.length &&
    (/^(wider)$/.test(action)
      ? !values[0][2].startsWith('m')
      : !['back', 'forward'].includes(action) || !values[0][2].startsWith('s'))
  )
    return unknown
  return { action, player, amount: Number(values[0]?.[1] ?? 0) }
}

// With no pair selected, suggest the most recent teammate to make contact.
// This is a direction for a hypothetical pass, never a claim of control.
function recentTouch(d, end) {
  const from = Math.max(0, end - 2 * HZ)
  const packets = d.archive.packetsFor(from, end)
  for (let i = packets.length - 1; i >= 0; i--) {
    const last = packets[i].events.findLast(
      (e) => e.time >= from / HZ && e.time <= end / HZ && ['touch', 'strike'].includes(e.kind),
    )
    if (last) return last.player
  }
}

export function routeEvidence(d, t, id, target, passer) {
  const end = Math.floor(t),
    f = d.archive.frame(end),
    p = find(f, id)
  if (!passer && find(f, target)?.team !== p.team) passer = recentTouch(d, end)
  const mate = [target, passer].map((x) => find(f, x)).find((o) => o && o.team === p.team && o.id !== id)
  if (!mate)
    return {
      source: 'Pitch geometry',
      headline: 'Choose a teammate',
      text: 'Use Look for to select the second shirt for a possible pass.',
    }
  let best
  for (let k = Math.max(end - 30, 0); k <= end; k++) {
    const seg = lane(d.archive.frame(k), id, mate.id)
    if (seg && (!best || seg.gap <= best.gap)) best = { ...seg, k }
  }
  if (!best)
    return {
      source: 'Pitch geometry',
      headline: 'No measured route',
      text: 'Both shirts and an opponent are needed.',
    }
  const a = mate.id === passer ? mate.id : id,
    b = a === id ? mate.id : id
  const now = lane(f, a, b)
  const view = { from: a, to: b, tick: end }
  const line = name(a) + ' to ' + name(b)
  const minimum =
    name(best.blocker) + ' came within ' + best.gap.toFixed(2) + ' m of that line at ' + fmt(best.k) + '.'
  const present =
    best.k === end ? '' : ' At ' + fmt(end) + ', the nearest opponent was ' + now.gap.toFixed(2) + ' m from it.'
  const headline = now.gap - best.gap > 0.5 ? line + ' opens up again' : line
  return {
    source: 'Straight line / ' + fmt(best.k),
    jump: best.k,
    other: mate.id,
    blocker: best.blocker,
    gap: best.gap,
    view,
    now: now.gap,
    headline,
    text: minimum + present + ' A clear line alone cannot guarantee a successful pass.',
  }
}
export function drawing(frame, id, point) {
  const g = propose(frame, id, point)
  if (!g) return null
  const explain = (n, plus, minus, neutral) =>
    Math.abs(n) < 0.005 ? neutral : Math.abs(n).toFixed(2) + ' m ' + (n > 0 ? plus : minus)
  return {
    ...g,
    headline: name(id) + ' / ' + dist(g.to, g.from).toFixed(1) + ' m move',
    text:
      explain(
        g.clearance,
        'more room from the nearest opponent',
        'less room from the nearest opponent',
        'No change in room',
      ) +
      '. ' +
      explain(g.ballDistance, 'farther from the ball', 'closer to the ball', 'No change in ball distance') +
      '. Drag the dotted shirt to revise. Everyone else stays fixed.',
  }
}

// Test the premise using contact events through the question, even when the
// selected passage spans a later turnover. A control credit is not a touch.
export function lossEvidence(data, tick, id, question, start) {
  if (
    !/\b(?:(?:lost|lose|losing) (?:it|the ball|possession)|(?:gave|give) (?:it|the ball) away|turned (?:it|the ball) over|dispossessed)\b/i.test(
      question,
    )
  )
    return null
  if (/\b(?:we|they|us|team|our side|if|would|might|could)\b/i.test(question)) return null
  const from = start <= tick ? start : Math.max(0, tick - 3 * HZ)
  const events = data.archive.events.filter(
    (e) => e.time >= from / HZ && e.time <= tick / HZ && ['strike', 'touch'].includes(e.kind),
  )
  const contact = events.findLast((e) => e.player === id)
  const last = events.at(-1)
  const source = 'Contact log / ' + fmt(from) + ' to ' + fmt(tick)
  const describe = (e) =>
    name(e.player) + (e.kind === 'strike' ? ' struck' : ' touched') + ' the ball at ' + e.time.toFixed(2) + ' s.'
  if (!contact)
    return {
      source,
      headline: 'No recorded touch by ' + name(id),
      text:
        (last ? describe(last) + ' ' : '') + 'This passage does not show ' + name(id) + ' giving the ball away.',
    }
  return {
    source,
    headline: 'Check the touch first',
    text:
      describe(contact) +
      ' ' +
      (last !== contact ? describe(last) + ' ' : '') +
      'A contact alone does not establish a loss of control.',
  }
}

// Read contiguous decision records backwards. The frame between two saved
// decisions is not an extra decision, even when the broadcast interpolates it.
export function runEvidence(data, t, id, target) {
  const end = Math.floor(t),
    { archive: a, ids } = data,
    index = ids.indexOf(id)
  const missing = {
    source: 'Player record / ' + fmt(end),
    headline: 'No matching change here',
    text: 'Choose a teammate and a moment when the selected player starts offering again after going for the ball.',
  }
  if (index < 0 || !ids.includes(target) || target === id || id.split('-')[0] !== target.split('-')[0])
    return missing
  const rows = []
  for (let k = end; k >= Math.max(0, end - 2 * HZ);) {
    if (!canInspect(data, k))
      return {
        ...missing,
        headline: 'Incomplete player record',
        text: 'I cannot trace the run from this part of the recording.',
      }
    const row = a.inspect(k, index)
    if (row.tick > end || row.tick > k || row.tick < end - 2 * HZ) break
    rows.push(row)
    k = row.tick - 1
  }
  if (rows[0]?.action !== 'support') return missing
  const n = rows.findIndex((row) => row.action !== 'support')
  if (n < 1) return missing
  const renew = rows[n - 1],
    pursuit = []
  for (const row of rows.slice(n)) {
    if (!['receive', 'chase'].includes(row.action)) break
    pursuit.unshift(row)
  }
  if (!pursuit.length || end - renew.tick > HZ) return missing
  const before = rows[n + pursuit.length]
  if (before?.action !== 'support') return missing
  const last = pursuit.at(-1)
  const age = (row) => row.tracks.find((q) => q.id === target)?.age
  const earlier = age(last),
    now = age(renew)
  const change =
    earlier === undefined && now === 0
      ? name(target) +
        ' is absent from the ' +
        fmt(last.tick) +
        ' record and in the record at ' +
        fmt(renew.tick) +
        '. That does not tell us why the run changed.'
      : 'The observations do not establish why the run changed.'
  const seenTouch = a.events.some(
    (e) =>
      e.time >= before.tick / HZ &&
      e.time <= renew.tick / HZ &&
      e.player === id &&
      ['touch', 'strike'].includes(e.kind),
  )
  const steps = pursuit.filter((q, i) => i === 0 || q.action !== pursuit[i - 1].action)
  const text =
    (steps.length <= 3 ? steps : [steps[0], steps.at(-1)])
      .map((q) => (q.action === 'chase' ? 'Chase' : 'Receive') + ' at ' + fmt(q.tick))
      .join('. ') +
    '. Support at ' +
    fmt(renew.tick) +
    '. ' +
    change
  return {
    source: 'Recorded requests / ' + fmt(before.tick) + ' to ' + fmt(renew.tick),
    headline: name(id) + ' offers again' + (seenTouch ? '' : ' without a recorded touch'),
    text,
    jump: before.tick,
    path: Array.from({ length: end - before.tick + 1 }, (_, i) => {
      const { x, y } = find(a.frame(before.tick + i), id)
      return { x, y }
    }),
    other: target,
    transition: renew.tick,
    steps: steps.map((s) => [s.tick, s.action]),
    seenTouch,
  }
}

export function asksAboutRun(question) {
  if (/\b(?:run|ran|running) out of (?:space|time|options|room)\b/i.test(question)) return false
  return /\b(?:run|running|his movement|direction|stop(?:ped)? (?:chasing|going for the ball)|(?:break|broke|breaking) off (?:the |his )?chase|offer again|changed course|go for it|went for it)\b/i.test(
    question,
  )
}

// Keep a question about the line distinct from one about the selected opponent.
// "It" follows the drawing, "him" follows the two explicit selects.
export function lineOfSight(data, tick, owner, view, question) {
  if (!view || ![view.from, view.to].includes(owner) || !question) return null
  const passer = /\b(?:the passer|the (?:man|player) on the ball)\b/i.test(question)
  if (!passer && (!/\b(?:it|lane|pass|route|option|run)\b/i.test(question) || /\b\d+\b/.test(question)))
    return null
  const observer = passer ? view.from : owner
  const other = observer === view.from ? view.to : view.from
  const at = passer ? view.tick : tick
  const evidence = sighting(data, at, observer, other)
  const anchor = data.archive.traceTick(at)
  let text = evidence.text
  if (evidence.kind === 'now')
    text =
      name(other) +
      ' was in ' +
      name(observer) +
      "'s fresh observations at " +
      fmt(anchor) +
      (anchor !== at ? ', the latest saved record before ' + fmt(at) : '') +
      '.'
  else if (evidence.kind === 'recorded' || evidence.kind === 'age-only')
    text = name(observer) + ' looking for ' + name(other) + '. ' + text
  const headline =
    evidence.kind === 'now' ? name(other) + ' is in ' + name(observer) + "'s record" : evidence.headline
  return {
    observer,
    other,
    at,
    passer,
    answer: {
      ...evidence,
      headline,
      other,
      view: passer ? null : view,
      text: text + ' This checks a player sighting. It cannot show that he saw a passing lane.',
    },
  }
}
