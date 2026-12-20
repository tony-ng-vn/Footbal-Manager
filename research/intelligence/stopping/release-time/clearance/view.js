const get = id => document.getElementById(id)
const ms = t => (t * 1000).toFixed(1) + ' ms'
const cm = m => (m * 100).toFixed(2) + ' cm'
const marks = [
  ['late', 'Recent', '#9dcdff'],
  ['combined', 'Both', '#f9c075'],
  ['actual', 'Strike', '#caff83']
]
const error = (gap, field) => Math.abs(gap[field] - gap.actual)
const change = gap => error(gap, 'combined') - error(gap, 'late')

function draw({ lane, score, metres }, gap) {
  const svg = get('pitch')
  svg.replaceChildren()
  function shape(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value)
    svg.appendChild(el)
  }
  // Rotate the original aim onto the horizontal axis. Preserve the endpoints.
  const { from, to } = lane
  const cos = metres ? (to.x - from.x) / metres : 1
  const sin = metres ? (to.y - from.y) / metres : 0
  function rotate(p, i) {
    const x = p.x - from.x, y = p.y - from.y
    const along = cos * x + sin * y, across = cos * y - sin * x
    const foot = Math.max(0, Math.min(metres, along))
    return { x: along, y: across, foot, id: p.id ?? lane.recent[i].id, gap: Math.hypot(along - foot, across) }
  }
  const nearest = marks.map(([key]) => {
    const rivals = key === 'actual' ? score.actual : gap.points[key]
    const first = rivals.map(rotate).sort((a, b) => a.gap - b.gap)[0]
    if (Math.abs(first.gap - gap[key]) > 1e-8) throw Error('Distance differs from the recorded score')
    return first
  })
  const left = Math.min(0, ...nearest.map(p => p.x)), right = Math.max(metres, ...nearest.map(p => p.x))
  const bottom = Math.min(0, ...nearest.map(p => p.y)), top = Math.max(0, ...nearest.map(p => p.y))
  const scale = Math.min(500 / (right - left), 240 / (top - bottom), 150)
  const X = v => 280 + scale * (v - (left + right) / 2)
  const Y = v => 154 - scale * (v - (top + bottom) / 2)
  const line = (x1, y1, x2, y2, stroke, width, dash = 'none') =>
    shape('line', { x1, y1, x2, y2, stroke, 'stroke-width': width, 'stroke-dasharray': dash })
  const grid = scale * (scale < 15 ? 5 : 1)
  for (let x = X(0) % grid; x < 560; x += grid) line(x, 0, x, 308, '#225040', 1)
  for (let y = Y(0) % grid; y < 308; y += grid) line(0, y, 560, y, '#225040', 1)
  line(X(0), Y(0), X(metres), Y(0), 'white', 3)
  shape('circle', { cx: X(0), cy: Y(0), r: 7, fill: 'white', stroke: '#091411', 'stroke-width': 2 })
  line(X(metres), Y(0) - 7, X(metres), Y(0) + 7, 'white', 3)
  nearest.forEach((p, i) => line(X(p.x), Y(p.y), X(p.foot), Y(0), marks[i][2], 2.5, ['none', '7 5', '2 4'][i]))
  nearest.forEach((p, i) => {
    const x = X(p.x), y = Y(p.y), color = marks[i][2]
    const coords = { 'data-key': marks[i][0], 'data-player': p.id }
    if (i === 1) shape('path', { ...coords, d: 'M' + x + ' ' + (y - 10) + 'l10 10 -10 10 -10 -10Z',
      fill: 'none', stroke: color, 'stroke-width': 3 })
    else shape('circle', { ...coords, cx: x, cy: y, r: i ? 15 : 5,
      stroke: color, fill: i ? 'none' : color, 'stroke-width': i ? 3 : 2 })
  })
  get('description').textContent = 'Blue dot for recent movement, gold diamond for both readings and green ring at contact. Each square spans ' +
    (scale < 15 ? '5 m.' : '1 m.')
  const names = nearest.map(p => p.id.replace('-', ' ').replace(/^./, c => c.toUpperCase()))
  const focus = new Set(names).size === 1 ? names[0] + ' was closest in both forecasts and at the strike.' :
    marks.map(([, label], i) => label + ' / ' + names[i]).join('  |  ') + '.'
  const summary = gap.context ?? 'Compared ' + lane.recent.length +
    (lane.recent.length === 1 ? ' opponent.' : ' opponents.')
  get('rivals').textContent = focus + ' ' + summary
}

const clock = get('clock'), subset = get('subset'), press = get('press'), seek = get('seek')
let samples = []

function display() {
  const index = Number(seek.value) - 1
  const row = samples[index]
  get('back').disabled = index <= 0
  get('next').disabled = index + 1 >= samples.length
  get('position').textContent = (row ? index + 1 : 0) + ' of ' + samples.length
  get('detail').hidden = !row?.score
  get('request').textContent = row ? 'Opening ' + row.seed + ' / ' + row.player + ' / Tick ' + row.tick : 'No matching requests'
  get('when').textContent = row ? 'Estimated ' + ms(row.revised) + ' after the request. ' +
    (row.delay === null ? 'No qualifying strike.' : 'Recorded strike after ' + ms(row.delay) + '.') : ''
  get('excluded').textContent = ''
  if (!row) return
  if (!row.score) {
    get('excluded').textContent = row.delay === null ? 'No strike to measure within the one-second window.' :
      !row.requestClean ? 'The strike did not qualify as an uninterrupted first request.' :
      'No defender was seen at all three times.'
    return
  }
  const gap = row.score[clock.value]
  const max = Math.max(1e-8, ...marks.map(([key]) => gap[key]))
  const bars = marks.map(([key, label, color]) => {
    const bar = document.createElement('div')
    bar.className = 'bar'
    bar.style.color = color
    bar.innerHTML = '<span>' + label + '</span><span><i style="width:' + 100 * gap[key] / max +
      '%"></i></span><b>' + cm(gap[key]) + '</b>'
    return bar
  })
  get('gaps').replaceChildren(...bars)
  get('effect').textContent = 'Recent missed by ' + cm(error(gap, 'late')) +
    '. Both missed by ' + cm(error(gap, 'combined')) + '.'
  draw(row, gap)
}

function filter() {
  const previous = samples[Number(seek.value) - 1]
  samples = rows.filter(row => {
    if (row.press !== Number(press.value)) return false
    if (subset.value === 'all') return true
    if (subset.value === 'excluded') return !row.score
    if (!row.score) return false
    if (subset.value === 'unpaired') return row.score.source !== 'paired'
    const delta = change(row.score[clock.value])
    if (subset.value === 'better') return delta < -1e-11
    if (subset.value === 'worse') return delta > 1e-11
    return true
  })
  seek.disabled = samples.length < 2
  seek.max = Math.max(1, samples.length)
  seek.value = Math.max(1, samples.indexOf(previous) + 1)
  display()
}
for (const menu of [press, clock, subset]) menu.addEventListener('change', filter)
seek.addEventListener('input', display)
get('back').addEventListener('click', () => { seek.stepDown(); display() })
get('next').addEventListener('click', () => { seek.stepUp(); display() })
for (const [id, sign] of [['gain', -1], ['loss', 1]]) {
  get(id).addEventListener('click', () => {
    subset.value = 'scored'
    filter()
    const changes = samples.map(row => sign * change(row.score[clock.value]))
    seek.value = 1 + changes.indexOf(Math.max(...changes))
    display()
  })
}
filter()
