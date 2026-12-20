const dot = (value, unit) => value.toFixed(2) + ' ' + unit
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const readings = values => values.length ? values.map(i => ms(i * 50)).join(' and ') : 'None'
const current = () => cases[Number($('case-id').value) - 1]
const selected = row => row.pairs.find(p => p.group === group && p.count === Number($('comparison').value.at(-1)))

function map({ early, late, actual }) {
  const field = $('field')
  field.replaceChildren()
  function shape(name, attrs) {
    const item = document.createElementNS('http://www.w3.org/2000/svg', name)
    for (const [k, v] of Object.entries(attrs)) item.setAttribute(k, v)
    field.append(item)
  }
  const errors = [early, late].filter(Boolean).map(p => distance(p, actual))
  const radius = Math.max(.25, Math.ceil(4 * Math.max(0, ...errors)) / 4)
  const ratio = 62 / radius
  shape('line', { x1: -120, x2: 120 })
  shape('line', { y1: -74, y2: 74 })
  for (const r of [31, 62]) shape('circle', { r })
  const shift = p => 'translate(' + (p.x - actual.x) * ratio + ' ' + (p.y - actual.y) * ratio + ')'
  if (early) shape('rect', { x: -5, y: -5, width: 10, height: 10, transform: shift(early), class: 'first' })
  if (late) shape('rect', { x: -8, y: -8, width: 16, height: 16, rx: 8, transform: shift(late), class: 'last' })
  shape('path', { d: 'M-4 -1H-1V-4H1V-1H4V1H1V4H-1V1H-4Z', class: 'actual' })
  $('scale').textContent = 'The white cross is the true position. The outer dashed ring is ' + dot(radius, 'm') + ' away.'
}

function inspect() {
  const row = current(), pair = selected(row)
  const i = $('rival').selectedIndex
  const rival = pair.rivals[i]
  const { actual, initial, full } = rival
  $('memory').textContent = (initial == null ? 'There was no prior track.' :
    'The previous reading was ' + ms(initial * 1000) + ' old.') +
    (pair.rivals.length === 1 ? ' Only this rival changes.' :
      ' Both schedules apply to all ' + pair.rivals.length + ' selected rivals together.')
  $('sights').replaceChildren()
  function strip(side, title, style) {
    const read = pair[side].reads[i], point = rival[side]
    const box = node('div', '', style)
    const bars = node('div', '', 'ruler')
    bars.setAttribute('aria-hidden', 'true')
    for (let t = 1; t <= row.limit; t++)
      bars.append(node('i', '', read.keep.includes(t) ? 'kept' : full.includes(t) ? 'available' : ''))
    const text = point ? dot(distance(point, actual), 'm') + ' position error / ' +
      dot(Math.hypot(point.vx - actual.vx, point.vy - actual.vy), 'm/s') + ' velocity error' : 'Track expired'
    box.append(node('strong', title + ' / ' + readings(read.keep)), bars, node('span', text))
    $('sights').append(box)
  }
  strip('early', 'Early / Blue square', 'first')
  strip('late', 'Late / Green ring', 'last')
  map(rival)
  $('cutoff').textContent = 'Errors use the rival position and velocity at ' + ms(row.limit * 50) +
    ', the end of this comparison window.'
  const { early, late } = pair.fixed
  const describe = pick => action(pick) + ' toward (' + pick.aim.x.toFixed(2) + ', ' + pick.aim.y.toFixed(2) + ') m.'
  $('fixed').textContent = early ? 'Only the selected rival records changed. Early / ' + describe(early) +
    ' Late / ' + describe(late) : 'No new choice with a visible ball at that instant.'
}

function show() {
  const row = current(), pair = selected(row)
  const select = $('case-id')
  $('previous').disabled = select.selectedIndex === 0
  $('next').disabled = select.selectedIndex === select.options.length - 1
  $('context').textContent = row.seed + ' / Press ' + row.press + ' / Tick ' + row.tick
  $('rival').replaceChildren(...pair.rivals.map(t => new Option(player(t.id), t.id)))
  const missed = pair.late.reads.find(r => r.received.length < r.keep.length)
  if (missed) $('rival').value = missed.id
  inspect()
  const missing = [pair.early, pair.late].map(p => p.reads.reduce((n, r) => n + r.keep.length - r.received.length, 0))
  const kept = missing.some(Boolean) ? 'Missed readings / Earlier ' + missing[0] + ', later ' + missing[1] + '.' :
    'Both paths received every selected update.'
  const movement = pair.split === null ? 'No movement command changed before closure.' :
    'Movement commands first differed at ' + ms(pair.split * 50) + '.'
  const showSeen = () => {
    const j = $('rival').selectedIndex
    const times = missing.some(Boolean) ? ' Live sightings of ' + player(pair.rivals[j].id) +
      ' / Early ' + readings(pair.early.reads[j].received) + ' / Late ' + readings(pair.late.reads[j].received) + '.' : ''
    $('outcome').textContent = kept + ' ' + movement + times
  }
  showSeen()
  $('rival').onchange = () => { inspect(); showSeen() }
  $('paths').replaceChildren()
  $('decisions').replaceChildren()
  path(row, 'Earlier', pair.early)
  path(row, 'Later', pair.late)
}

function choose(id) {
  group = $('comparison').value.split('-')[0]
  const entries = cases.flatMap((row, i) => selected(row) ?
    [new Option('Case ' + (i + 1) + ' / ' + player(row.player), String(i + 1))] : [])
  $('case-id').replaceChildren(...entries)
  if (entries.some(option => option.value === id)) $('case-id').value = id
  show()
}

$('comparison').onchange = () => choose($('case-id').value)
$('case-id').onchange = show
$('next').onclick = () => { $('case-id').selectedIndex++; show() }
$('previous').onclick = () => { $('case-id').selectedIndex--; show() }
for (const { text, key, id } of examples) {
  const button = node('button', text)
  button.type = 'button'
  button.onclick = () => { $('comparison').value = key; choose(String(id)) }
  $('examples').append(button)
}
$('examples').firstElementChild.click()
