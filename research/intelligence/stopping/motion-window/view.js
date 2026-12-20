const node = id => document.getElementById(id)
const diagram = node('diagram')
const basis = {
  late: 'Keep moving at the speed and direction seen over the last 50 ms.',
  early: 'Use the average movement over the last 200 ms.',
  combined: 'Use both intervals to estimate a change in speed and direction.',
  still: 'Hold the rival at the latest observed position.'
}
let key = 'combined'

function shape(tag, attributes, text) {
  const item = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) item.setAttribute(name, value)
  if (text) item.textContent = text
  diagram.appendChild(item)
  return item
}

function draw(play, reveal) {
  // Rotate the actual segment onto the x axis. Use one uniform scale.
  const dx = play.b.x - play.a.x, dy = play.b.y - play.a.y
  const d = Math.hypot(dx, dy)
  function turn(p) {
    const x = p.x - play.a.x, y = p.y - play.a.y
    return { x: (dx * x + dy * y) / d, y: (dx * y - dy * x) / d }
  }
  const foot = p => ({ x: Math.max(0, Math.min(d, p.x)), y: 0 })
  const tracks = play.tracks.map(t => Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'actual' || reveal)
    .map(([k, v]) => [k, k === 'id' ? v : turn(v)])))
  const nearest = field => tracks.find(t => {
    const p = t[field]
    return Math.abs(Math.hypot(p.x - foot(p).x, p.y) - play.gap[field]) < 1e-8
  })
  const focus = nearest('still')
  for (const field of Object.keys(play.gap)) {
    if (field === 'actual' && !reveal) continue
    if (nearest(field) !== focus) throw Error('A second rival was closest. Show both rivals for this example.')
  }
  const positions = ['first', 'second', 'still', 'late', 'early', 'combined'].map(k => focus[k])
  const x0 = Math.min(0, ...positions.map(p => p.x))
  const x1 = Math.max(.1, ...positions.map(p => p.x))
  const y0 = Math.min(0, ...positions.map(p => p.y))
  const y1 = Math.max(0, ...positions.map(p => p.y))
  const scale = Math.min(385 / (x1 - x0), 232 / (y1 - y0), 340)
  const ox = 240 - scale * (x0 + x1) / 2, oy = 165 + scale * (y0 + y1) / 2
  const X = x => ox + scale * x, Y = y => oy - scale * y
  const line = (a, b, color, width, dash = 'none') => shape('line',
    { x1: X(a.x), y1: Y(a.y), x2: X(b.x), y2: Y(b.y), stroke: color,
      'stroke-linecap': 'round', 'stroke-width': width, 'stroke-dasharray': dash })
  const dot = (p, r, fill, stroke, width = 2) =>
    shape('circle', { cx: X(p.x), cy: Y(p.y), r, fill, stroke, 'stroke-width': width })
  diagram.replaceChildren()
  for (let x = 0; x < 600; x += scale / 4)
    shape('path', { d: 'M' + x + ' 0v354', stroke: '#255342' })
  for (let y = 0; y < 354; y += scale / 4)
    shape('path', { d: 'M0 ' + y + 'h600', stroke: '#255342' })
  shape('path', { d: 'M' + ox + ' ' + oy + 'H569m-12 -7 12 7 -12 7',
    stroke: '#f7fffe', 'stroke-width': 3, fill: 'none' })
  shape('text', { x: 573, y: oy + (oy < 170 ? 28 : -16), 'text-anchor': 'end' }, 'Aim ' + d.toFixed(1) + ' m')
  const past = '#f7bf70', predicted = '#96ccff', actual = '#caff83'
  const p = focus[key], q = focus.actual
  if (reveal && (X(q.x) < 14 || X(q.x) > 586 || Y(q.y) < 14 || Y(q.y) > 340))
    throw Error('Measured position outside the detail view')
  line(focus.first, focus.second, past, 3)
  line(focus.second, focus.still, past, 3)
  line(focus.still, p, predicted, 2, '5 6')
  line(p, foot(p), predicted, 3)
  if (reveal) line(q, foot(q), actual, 3, '4 5')
  dot({ x: 0, y: 0 }, 8, 'white', '#091411', 3)
  dot(focus.first, 4, '#133d31', past)
  dot(focus.second, 5, '#133d31', past)
  dot(focus.still, 6, past, '#091411')
  shape('path', { d: 'M' + X(p.x) + ' ' + (Y(p.y) - 9) + 'l9 9 -9 9 -9 -9Z', fill: predicted,
    stroke: '#091411', 'stroke-width': 2 })
  if (reveal) dot(q, 10, 'none', actual, 3)
  shape('path', { d: 'M26 316v8m0 -4h' + scale / 4 + 'm0 -4v8', stroke: '#d2e4df', 'stroke-width': 2 })
  shape('text', { x: 36 + scale / 4, y: 326 }, '25 cm')
  node('description').textContent = 'White marks the ball and pass direction. Gold tracks ' + focus.id +
    ' from 200 ms ago to now. The blue diamond predicts the next 250 ms.' +
    (reveal ? ' The green ring shows the later position.' : '')
}

function display() {
  const play = plays[Number(node('play').value)]
  const reveal = node('truth').checked
  const cm = value => (value * 100).toFixed(1) + ' cm'
  node('situation').textContent = 'Opening ' + play.seed + ' / ' + play.player
  node('basis').textContent = basis[key]
  node('predicted').textContent = cm(play.gap[key])
  node('measured').textContent = reveal ? cm(play.gap.actual) : 'Hidden'
  node('error').textContent = reveal ? cm(Math.abs(play.gap.actual - play.gap[key])) : 'Hidden'
  node('action').textContent = play.choices[key] === 'go' ? 'Start now' : 'Wait 50 ms'
  const detail = 'The passer saw ' + play.tracks.length +
    ' rivals at all three times. Lines to the lane show the shortest gaps, including the end points.'
  node('context').textContent = detail
  if (reveal && key !== 'late') {
    const change = Math.abs(play.gap[key] - play.gap.actual) - Math.abs(play.gap.late - play.gap.actual)
    node('context').textContent += ' This estimate missed by ' + cm(Math.abs(change)) +
      (change < 0 ? ' less' : ' more') + ' than the 50 ms estimate.'
  }
  for (const button of document.querySelectorAll('[data-key]'))
    button.setAttribute('aria-pressed', String(button.dataset.key === key))
  draw(play, reveal)
}
for (const button of document.querySelectorAll('[data-key]')) {
  button.addEventListener('click', () => { key = button.dataset.key; display() })
}
node('play').addEventListener('change', display)
node('truth').addEventListener('change', display)
display()
