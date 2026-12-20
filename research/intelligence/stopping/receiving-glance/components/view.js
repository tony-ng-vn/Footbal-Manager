const checks = [...document.querySelectorAll('input[type=checkbox]')]
const current = () => cases[Number($('example').value)]
const score = v => v.toFixed(3)
const gap = v => v.outlet ? v.outlet.utility - v.carry.utility : null
const metres = p => '(' + p.x.toFixed(2) + ', ' + p.y.toFixed(2) + ') m'
const same = (a, b) => a.action === b.action && a.receiver === b.receiver &&
  a.swing === b.swing && a.aim.x === b.aim.x && a.aim.y === b.aim.y

function table(title, headings, rows) {
  const item = node('table')
  item.append(node('caption', title))
  const labels = item.createTHead().insertRow()
  for (const name of headings) {
    const cell = node('th', name)
    cell.scope = 'col'
    labels.append(cell)
  }
  const body = item.createTBody()
  for (const row of rows) {
    const line = body.insertRow()
    row.forEach((value, i) => {
      const cell = node(i ? 'td' : 'th', value)
      if (!i) cell.scope = 'row'
      cell.dataset.label = headings[i]
      line.append(cell)
    })
  }
  return item
}

function card(id, title, variant) {
  const { pick, outlet, carry } = variant
  const rows = []
  function costs(label, bid) {
    rows.push([label, score(bid.benefit), score(bid.cost), score(5 * bid.risk), score(bid.utility)])
  }
  costs('Best carry', carry)
  if (outlet) costs(player(outlet.receiver), outlet)
  const margin = gap(variant)
  const recipient = current().recipient
  const missing = recipient ? 'No pass to ' + player(recipient) + ' was offered.' : 'No fixed pass for comparison.'
  const text = margin === null ? missing : 'Pass margin ' + (margin > 0 ? '+' : '') + score(margin)
  $(id).replaceChildren(node('small', title), node('h3', action(pick)),
    table('Scores at this decision', ['Option', 'Benefit', 'Prep', 'Risk cost', 'Score'], rows),
    node('p', text), node('small', 'Winning score ' + score(variant.winner) + ' / ' + pick.candidates.length + ' outlets'))
}

// Keep distances on both axes on the same metre scale.
function map(start, end, origin, early, late) {
  const svg = $('pitch')
  svg.replaceChildren()
  const points = [start, end, origin, early, late]
  const center = axis => {
    const values = points.map(p => p[axis])
    return (Math.min(...values) + Math.max(...values)) / 2
  }
  const cx = center('x'), cy = center('y')
  const k = Math.min(90, ...points.flatMap(p => [175 / Math.abs(p.x - cx), 69 / Math.abs(p.y - cy)]))
  const x = p => 200 + k * (p.x - cx), y = p => 91 + k * (p.y - cy)
  function draw(tag, attrs) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value)
    svg.append(element)
  }
  for (let i = Math.ceil(cx - 200 / k); i < cx + 200 / k; i++)
    draw('line', { x1: x({ x: i }), x2: x({ x: i }), y1: 0, y2: 182 })
  for (let i = Math.ceil(cy - 91 / k); i < cy + 91 / k; i++)
    draw('line', { y1: y({ y: i }), y2: y({ y: i }), x1: 0, x2: 400 })
  draw('line', { x1: x(start), x2: x(end), y1: y(start), y2: y(end), class: 'line' })
  draw('circle', { cx: x(start), cy: y(start), r: 4, class: 'ball' })
  draw('line', { x1: x(early), x2: x(late), y1: y(early), y2: y(late), class: 'span' })
  draw('rect', { x: x(origin) - 3.5, y: y(origin) - 3.5, width: 7, height: 7, class: 'origin' })
  for (const [p, style, r] of [[late, 'last', 11], [early, 'first', 7]])
    draw('circle', { cx: x(p), cy: y(p), r, class: style })
}

function showRoute(variant, lateAge) {
  const route = variant.route
  const initial = current().variants[0].route
  $('route').hidden = !route
  $('missing').textContent = !route && initial ? 'The original carry is unavailable with these readings.' : ''
  if (!route) return
  const rival = current().rivals.find(r => r.id === $('rival').value)
  const origin = variant.fields.includes('position') ? rival.late : rival.early
  const a = route.early.positions.find(p => p.id === rival.id), b = route.late.positions.find(p => p.id === rival.id)
  map(route.start, route.end, origin, a, b)
  const d = Math.hypot(a.x - b.x, a.y - b.y)
  $('forecast').textContent = player(rival.id) + ' seen ' + ms(1000 * rival.early.age) + ' or ' +
    ms(1000 * rival.late.age) + ' ago. Keeping position and velocity fixed puts the forecasts ' +
    d.toFixed(3) + ' m apart. Each grid square is one metre.'
  $('risk-intro').textContent = 'Keep the original carry and its estimated ' + ms(route.delay * 1000) +
    ' preparation. Change how far ahead the player projects the defenders, then how much weight to give the threat.'
  const risk = table('Interception cost on the original carry', ['Projection', 'Older weight', 'Fresher weight'],
    [route.early, route.late].map((v, i) => [i ? 'Fresher' : 'Older', score(5 * v.early), score(5 * v.late)]))
  const side = lateAge ? 'late' : 'early'
  const leaders = route[side].leaders[side]
  risk.tBodies[0].rows[+lateAge].cells[1 + Number(lateAge)].className = 'active'
  $('risk').replaceChildren(risk)
  $('threat').textContent = 'The highlighted cost uses the selected age for both steps. ' +
    (leaders.length ? 'The biggest threat comes from ' + leaders.map(player).join(', ') + '.' : 'No positive threat.')
}

function update() {
  const { variants } = current()
  const enabled = checks.filter(c => c.checked).map(c => c.value)
  const picked = variants.find(r => r.fields.length === enabled.length && enabled.every(f => r.fields.includes(f)))
  const first = variants[0], last = variants.at(-1)
  $('early').setAttribute('aria-pressed', picked === first)
  $('late').setAttribute('aria-pressed', picked === last)
  card('baseline', 'Early schedule', first)
  const label = picked === first ? 'Same early readings' : picked === last ? 'Late schedule' : 'Hypothetical mix'
  card('chosen', label, picked)
  const a = first.pick, b = picked.pick
  const choice = same(a, b) ? 'The same kick won.' : action(a) === action(b) ? 'The aim or swing changed.' : 'The choice changed.'
  const changed = [a, b].map((p, i) => p.candidates.filter(t => !(i ? a : b).candidates.includes(t)).map(player))
  const lost = changed[0].length ? ' Lost ' + changed[0].join(', ') + '.' : ''
  const gained = changed[1].length ? ' Added ' + changed[1].join(', ') + '.' : ''
  $('difference').textContent = choice + ((lost + gained) || ' The same passing options were available.')
  showRoute(picked, enabled.includes('age'))
  const details = [a, b, last.pick].map((p, i) => [
    ['Early', 'Selected', 'Late'][i], action(p), metres(p.aim), p.swing.toFixed(3), p.candidates.map(player).join(', ') || 'None',
  ])
  $('options').replaceChildren(table('Choices and available teammates', ['View', 'Choice', 'Aim', 'Swing', 'Options'], details))
}

function toggle(late) {
  for (const check of checks) check.checked = late && !check.disabled
  update()
}

function choose() {
  const row = current()
  const { variants, rivals } = row
  const first = variants[0].pick, last = variants.at(-1).pick
  $('previous').disabled = $('example').selectedIndex === 0
  $('next').disabled = $('example').selectedIndex === $('example').options.length - 1
  $('context').textContent = 'Opening ' + row.seed + ' / Press ' + row.press + ' / Tick ' + row.tick
  const verb = p => p.receiver ? 'pass to ' + player(p.receiver) : p.action
  $('schedule').textContent = 'At ' + ms(50 * row.limit) + ', ' + player(row.player) + ' chose to ' +
    verb(first) + ' with early readings and ' + verb(last) + ' with late ones. Change one or more inputs for ' +
    rivals.map(r => player(r.id)).join(', ') + '.'
  for (const check of checks) check.disabled = !variants.at(-1).fields.includes(check.value)
  $('presence').hidden = checks.find(c => c.value === 'presence').disabled
  $('rival').replaceChildren(...rivals.filter(r => r.early && r.late).map(r => new Option(player(r.id), r.id)))
  function result(pick, expected) {
    return action(pick) + (same(pick, expected) ? ' (same kick)' : '')
  }
  $('swaps').replaceChildren(table('Matching the opposite schedule, including aim and swing',
    ['Opponent', 'Forward', 'Reverse'],
    row.swaps.map(s => [player(s.id), result(s.forward, last), result(s.reverse, first)])))
  toggle(true)
}

function list() {
  const show = $('group').value
  const options = []
  cases.forEach((row, i) => {
    if (show !== 'all' && row.kind !== 'switch' && !(show === 'kick' && row.kind === 'kick')) return
    const name = row.group === 'earlier' ? 'Seen by both' : 'Glance only'
    const item = new Option('Case ' + row.index + ' / ' + name + ' / ' + (row.count === 1 ? 'One look' : 'Two looks'), i)
    if (row.index === 57 && row.group === 'exclusive' && row.count === 2) options.unshift(item)
    else options.push(item)
  })
  $('example').replaceChildren(...options)
  choose()
}

$('group').onchange = list
$('example').onchange = choose
$('previous').onclick = () => { $('example').selectedIndex--; choose() }
$('next').onclick = () => { $('example').selectedIndex++; choose() }
$('early').onclick = () => toggle(false)
$('late').onclick = () => toggle(true)
$('rival').onchange = update
for (const check of checks) check.onchange = update
list()
