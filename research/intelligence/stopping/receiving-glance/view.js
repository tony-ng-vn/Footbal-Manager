const $ = id => document.getElementById(id)
const modes = ['parent', 'glance']
const label = id => id.replace('-', ' ')
const name = cases[0].access ? { parent: 'Wait 250 ms', glance: 'Early access' } :
  { parent: 'Usual gaze', glance: 'Inside glance' }
const number = id => Number(id.split('-')[1])
const list = ids => ids.length ? ids.map(number).sort((a, b) => a - b).join(', ') : 'none'
const delay = t => t === null ? 'Absent' : Math.round(1000 * t) + ' ms'
const seconds = r => (r.tick / 20).toFixed(2) + ' s'
let at = 'later'
let current

function text(tag, value) {
  const el = document.createElement(tag)
  el.textContent = value
  return el
}

function roster(row) {
  const players = new Map()
  for (const frame of [row.start, row.first.parent, row.first.glance, row.later.parent, row.later.glance])
    for (const p of frame.others) players.set(p.id, p)
  $('track').replaceChildren(new Option('All players', ''))
  const order = [...players.values()].sort((a, b) => a.team - b.team || number(a.id) - number(b.id))
  for (const { id, team } of order)
    $('track').add(new Option((team === row.self.team ? 'Teammate ' : 'Rival ') + label(id), id))
  const test = row.later.check
  if (test) $('track').value = test.offset[0] ?? test.gained[0]?.id ?? test.lost[0]?.id ?? ''
}

function draw(key, self, view, options, estimate) {
  const field = $(key + '-field')
  field.replaceChildren()
  function shape(tag, attrs, title) {
    const el = document.createElementNS(field.namespaceURI, tag)
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
    if (title) {
      const info = document.createElementNS(field.namespaceURI, 'title')
      info.textContent = title
      el.append(info)
    }
    field.append(el)
  }
  shape('path', { class: 'lines', d: 'M-52.5 -34H52.5V34H-52.5Z M0 -34V34' })
  shape('circle', { class: 'lines', cx: 0, cy: 0, r: 9.15 })
  for (const side of [-1, 1]) shape('path', { class: 'lines', transform: 'scale(' + side + ',1)',
    d: 'M52.5 -20.16H36V20.16H52.5 M52.5 -9.16H47V9.16H52.5 M52.5 -3.66H54V3.66H52.5' })
  if (estimate != null) {
    const x = self.team ? -estimate : estimate
    shape('line', { class: 'estimate', x1: x, x2: x, y1: -34, y2: 34 }, 'Estimated offside line')
  }
  const fresh = view.others.filter(p => p.age === 0)
  const mates = fresh.filter(p => p.team === self.team).length
  for (const p of view.others) {
    const mate = p.team === self.team
    const cls = (mate ? 'mate' : 'rival') + (p.age ? ' memory' : '')
    const title = label(p.id) + (p.age ? ', seen ' + delay(p.age) + ' ago' : ', seen now')
    if (options?.includes(p.id)) shape('circle', { class: 'eligible', cx: p.x, cy: p.y, r: 1.9 })
    if (mate) shape('circle', { class: cls, cx: p.x, cy: p.y, r: .96 }, title)
    else shape('rect', { class: cls, x: p.x - .89, y: p.y - .89, width: 1.78, height: 1.78 }, title)
  }
  const turn = 'translate(' + self.x + ' ' + self.y + ') rotate(' + (180 * view.gaze / Math.PI) + ')'
  shape('path', { class: 'bearing', d: 'M0 0H9 M7 -1.4L9 0L7 1.4', transform: turn })
  shape('circle', { class: 'receiver', cx: self.x, cy: self.y, r: 1.5 }, label(self.id))
  if (view.ball) shape('circle', { class: 'ball', cx: view.ball.x, cy: view.ball.y, r: .8 }, 'Ball')
  const track = $('track').value
  const subject = view.others.find(p => p.id === track)
  const status = $(key + '-status')
  if (subject) {
    shape('circle', { class: 'focus', cx: subject.x, cy: subject.y, r: 3.2 })
    let detail = subject.age ? 'Last seen ' + delay(subject.age) + ' ago.' : 'In sight now.'
    if (options && subject.team === self.team) detail += options.includes(track) ? ' Eligible for a pass.' : ' Outside the options.'
    status.textContent = detail
  } else status.textContent = track ? 'No current or remembered position.' : ''
  const line = estimate == null ? '' : ' Estimated line ' + estimate.toFixed(2) + ' m past halfway.'
  $(key + '-label').textContent = 'In sight now (' + mates + ' teammates, ' + (fresh.length - mates) + ' rivals).' + line
  $(key + '-options').textContent = options ? (options.length ? 'Eligible shirts include ' + list(options) + '.' : 'No eligible teammates.') :
    'The decision to look comes after this observation.'
}

function evidence(note, check) {
  const why = { teammate: 'The teammate records alone explain this change.',
    defender: 'The defender records alone explain this change.',
    both: 'Both updates were needed.', either: 'Either update was enough.' }
  const where = { eligible: 'Passed both checks.', close: 'Too close.', beyond: 'Beyond the line.' }
  note.append(text('h3', 'Check against the pitch'),
    text('p', 'The actual line was ' + check.line.actual.toFixed(2) +
      ' m past halfway at this instant. The chooser needs at least 2 m from the ball and an onside position. ' +
      'A real pass is judged at the strike.'))
  for (const [kind, items] of [['Gained', check.gained], ['Lost', check.lost]]) {
    for (const item of items) {
      const row = document.createElement('p')
      row.append(text('strong', kind + ' ' + label(item.id) + '. '), why[item.update] + ' ',
        'The player was ' + item.metres.toFixed(2) + ' m from the ball and ' + Math.abs(item.forward).toFixed(2) +
        (item.forward < 0 ? ' m behind halfway. ' : ' m past halfway. '), where[item.position])
      note.append(row)
    }
  }
  for (const id of check.offset) note.append(text('p', 'The updates cancelled for ' + label(id) +
    '. A single update changed eligibility, but using both left it unchanged.'))
}

function compare(row) {
  const snap = row[at]
  const initial = at === 'start'
  for (const key of modes) draw(key, initial ? row.self : snap.self, initial ? snap : snap[key],
    initial ? null : snap.delta.candidates[key], snap.check?.line[key])
  const note = $('difference')
  if (initial) {
    note.replaceChildren(text('strong', 'Both receivers have the same information.'),
      text('p', 'Move to 50 ms to see the first observation after the glance.'))
    return
  }
  const { options, rivals, mates } = snap.delta
  const trade = change => change.gained.length + ' gained and ' + change.lost.length + ' lost'
  note.replaceChildren(text('strong', 'Eligible outlets, ' + trade(options) + '.'),
    text('p', 'Shirt numbers gained (' + list(options.gained) + ') and lost (' + list(options.lost) + ').'),
    text('p', 'Fresh rival sightings, ' + trade(rivals) + '. Fresh teammate sightings, ' + trade(mates) + '.'))
  if (snap.check) evidence(note, snap.check)
}

const endpoints = { pass: 'Pass strike', other: 'Another player intervened', differentKick: 'Different kick',
  whistle: 'Stoppage', shared: 'Simultaneous contest', timeout: 'Three seconds elapsed' }

function pick(title, choice) {
  const { receiver, candidates, aim, swing } = choice
  const card = document.createElement('article')
  const action = receiver ? 'Pass to ' + label(receiver) : 'Carry'
  card.append(text('h3', title), text('strong', action),
    text('p', 'Eligible teammates (' + list(candidates) + ').'),
    text('p', 'Aim (' + aim.x.toFixed(2) + ', ' + aim.y.toFixed(2) + ') m. Requested swing ' +
      swing.toFixed(2) + ' m/s.'))
  return card
}

function ranking({ choice, player }) {
  const cards = $('ranking'), note = $('reason')
  cards.replaceChildren()
  if (!choice) {
    note.replaceChildren(text('strong', 'No new kick choice for ' + label(player) + '.'),
      text('p', 'The opportunity closed before the usual receiver made a new commitment.'))
    return
  }
  const { before, after, ms, newer, older } = choice
  cards.append(pick('Usual observations', before))
  note.replaceChildren(text('strong', 'First choice by ' + label(player) + ' after ' + ms + ' ms.'))
  if (!after || !choice.agreedBefore) {
    note.append(text('p', after ? 'Excluded because the earlier intentions already differed.' :
      'Excluded because the ball was not fresh in both views.'))
    return
  }
  cards.append(pick('Defender records from the glance', after))
  const added = after.candidates.filter(id => !before.candidates.includes(id))
  const removed = before.candidates.filter(id => !after.candidates.includes(id))
  let detail = choice.newKick ? 'The receiver kept the action but changed the aim or swing.' : 'The kick stayed the same.'
  if (choice.newAction && after.receiver)
    detail = 'The receiver switched to a pass. The target was ' +
      (before.candidates.includes(after.receiver) ? 'already eligible.' : 'newly eligible.')
  else if (choice.newAction) detail = 'The receiver switched from a pass to a carry.'
  note.append(text('p', detail),
    text('p', 'Defender records newer or added (' + list(newer) + '), older or missing (' + list(older) + ').'),
    text('p', 'Eligible teammates gained (' + list(added) + ') and lost (' + list(removed) + ').'))
  if (ms < 250) note.append(text('p', 'This choice came before the 250 ms snapshot.'))
}

function result(r, key) {
  const arm = r[key]
  const section = document.createElement('article')
  section.append(text('h3', name[key]))
  const table = document.createElement('dl')
  for (const [title, value] of [['First contact', arm.contact], ['Pass request', arm.request], ['Pass strike', arm.strike]])
    table.append(text('dt', title), text('dd', delay(value)))
  section.append(table, text('p', endpoints[arm.stop] + '. ' +
    (arm.direct ? 'Direct to ' + label(arm.direct) + '.' : 'No direct reception.')))
  if (arm.control) section.append(text('p', 'Next control by ' + label(arm.control.player) + ' after ' +
    arm.control.delay.toFixed(3) + ' s from the strike.'))
  return section
}

function explain({ parent, glance }) {
  if (parent.strike === null && glance.strike === null) return 'Neither version got a qualifying pass away.'
  if (parent.strike === null) return 'Only the glance led to a pass strike.'
  if (glance.strike === null) return 'Only the usual gaze led to a pass strike.'
  const delta = 1000 * (glance.strike - parent.strike)
  if (Math.abs(delta) <= .00001) return 'Both versions struck at the same time.'
  return 'The ball left ' + Math.abs(delta).toFixed(3) + ' ms ' + (delta < 0 ? 'earlier' : 'later') + ' with a glance.'
}

const origins = { teammatePass: 'Teammate pass', otherTeammate: 'Teammate touch or kick',
  opponent: 'Opponent last touched', self: 'Own touch', unknown: 'No previous impulse' }

function show() {
  const i = $('case').selectedIndex
  const row = cases[i]
  if (current !== row) roster(row)
  if (current !== row && 'scores' in row) showScores(row.scores)
  if (current !== row && 'cuts' in row) showWindows(row)
  if (current !== row && 'execution' in row) showExecution(row)
  if (current !== row && 'access' in row) showAccess(row)
  if ('sightings' in row) showSightings(row)
  current = row
  $('back').disabled = i === 0
  $('next').disabled = i === cases.length - 1
  for (const el of $('stories').children) el.setAttribute('aria-pressed', el.value === String(i))
  for (const el of document.querySelectorAll('[data-at]')) el.setAttribute('aria-pressed', el.dataset.at === at)
  $('scene').textContent = origins[row.source] + ' / ' + label(row.player) + ' attacks ' +
    (row.self.team ? 'left' : 'right') + ' / ' + seconds(row)
  compare(row)
  if ('choice' in row) ranking(row)
  $('results').replaceChildren(...modes.map(key => result(row, key)))
  $('timing').textContent = row.access ? explainAccess(row) : explain(row)
}

cases.forEach((r, i) => {
  const labelText = (i + 1) + '. ' + r.seed + ' / ' + r.press + ' / ' + label(r.player) + ' / ' + seconds(r)
  $('case').add(new Option(labelText, i))
})
const paired = r => r.parent.strike !== null && r.glance.strike !== null
const earlier = r => paired(r) ? r.parent.strike - r.glance.strike : -Infinity
const largest = Math.max(...cases.map(earlier))
const examples = [
  ['Earlier pass', r => earlier(r) === largest],
  ['Lost pass', r => r.parent.strike !== null && r.glance.strike === null],
  ['Extra pass', r => r.glance.strike !== null && r.parent.strike === null],
  ['Direct reception', r => r.glance.direct || r.parent.direct],
  ['Lost outlet', r => r.later.delta.options.lost.length],
]
if ('choice' in cases[0]) examples.splice(0, 1,
  ['Carry to pass', r => r.choice?.newAction && r.choice.after.receiver && earlier(r) === largest],
  ['Pass to carry', r => r.choice?.newAction && r.choice.before.receiver],
  ['Adjusted carry', r => r.choice?.newKick && !r.choice.newAction && !r.choice.before.receiver],
  ['No new choice', r => !r.choice],
  ['Earlier split', r => r.choice && !r.choice.agreedBefore],
  ['Before 250 ms', r => r.choice?.ms < 250],
)
else if (cases[0].later.check) examples.unshift(
  ['Defender update', r => r.later.check.gained.some(o => o.update === 'defender' && o.sighting === 'both')],
  ['Both updates', r => r.later.check.gained.length === 1 && r.later.check.gained[0].update === 'both'],
  ['Updates cancel', r => r.later.check.offset.length],
)
if ('scores' in cases[0]) examples.splice(0, 3, ...scoreExamples())
if ('cuts' in cases[0]) examples.splice(2, 1, ...windowExamples())
if ('execution' in cases[0]) examples.splice(0, 3, ...executionExamples())
if ('access' in cases[0]) examples.splice(0, examples.length, ...accessExamples())
if ('sightings' in cases[0]) examples.splice(0, examples.length, ...sightingExamples())
for (const [title, match, focus] of examples) {
  const button = text('button', title)
  button.value = cases.findIndex(match)
  const existing = $('stories').querySelector('button[value="' + button.value + '"]')
  if (existing) {
    existing.textContent += ' / ' + title
    continue
  }
  button.onclick = () => {
    $('case').selectedIndex = Number(button.value)
    at = 'later'
    show()
    if (focus) focus(current)
  }
  $('stories').append(button)
}
for (const el of document.querySelectorAll('[data-at]')) el.onclick = () => { at = el.dataset.at; show() }
$('case').onchange = show
$('track').onchange = show
$('back').onclick = () => { $('case').selectedIndex -= 1; show() }
$('next').onclick = () => { $('case').selectedIndex += 1; show() }
$('case').selectedIndex = cases.findIndex(examples[0][1])
show()
