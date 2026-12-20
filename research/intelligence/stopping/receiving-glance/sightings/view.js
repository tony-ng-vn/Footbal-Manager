function newlyEarlier(p) {
  return !p.mate && p.initial !== 0 && p.order === 'earlier'
}

function timingLabel(p) {
  const shift = (p.full[0] - p.restricted[0]) * 50
  return ({ earlier: -shift + ' ms earlier', later: shift + ' ms later', fullOnly: 'Only with early access',
    restrictedOnly: 'Only after waiting', tie: 'Same time', neither: 'No update' })[p.order]
}

function sightingExamples() {
  const options = [
    ['Earlier sight', p => newlyEarlier(p) && p.difference === 'sight'],
    ['Different motion', p => newlyEarlier(p) && p.difference === 'motion'],
    ['Caught up', p => newlyEarlier(p) && p.difference === 'same'],
    ['Later sight', p => !p.mate && p.initial !== 0 && p.order === 'later'],
    ['Only after waiting', p => !p.mate && p.initial !== 0 && p.order === 'restrictedOnly'],
  ]
  const used = new Set()
  const examples = []
  for (const [title, test] of options) {
    const matches = cases.filter(r => !used.has(r) && r.sightings.tracks.some(test))
    const row = matches.find(r => r.sightings.choices && earlier(r) === largest) ||
      matches.find(r => r.sightings.choices) || matches[0]
    if (!row) continue
    used.add(row)
    examples.push([title, r => r === row, () => followIdentity(row.sightings.tracks.find(test).id)])
  }
  return examples.concat(accessExamples())
}

function followIdentity(id) {
  $('track').value = id
  show()
}

function identities(row) {
  const tracks = row.sightings.tracks
  const options = tracks.slice().sort((a, b) => Number(a.mate) - Number(b.mate) || number(a.id) - number(b.id))
  const list = $('who')
  list.replaceChildren()
  $('track').replaceChildren(new Option('All players', ''))
  for (const p of options) {
    const title = (p.mate ? 'Teammate ' : 'Rival ') + label(p.id)
    $('track').add(new Option(title, p.id))
    list.add(new Option(title + ' / ' + (p.initial === 0 ? 'Repeat / ' : '') + timingLabel(p), p.id))
  }
  const first = options.find(p => newlyEarlier(p) && p.difference !== 'same') ||
    options.find(newlyEarlier) || options.find(p => !p.mate && p.initial !== 0 && p.order !== 'neither') || options[0]
  $('track').value = list.value = first.id
  list.onchange = () => followIdentity(list.value)
  $('prior-id').onclick = () => followIdentity(list.options[list.selectedIndex - 1].value)
  $('next-id').onclick = () => followIdentity(list.options[list.selectedIndex + 1].value)
}

function observationLine(title, times, ticks) {
  const box = document.createElement('div')
  const head = text('div', '')
  head.className = 'label'
  head.append(text('strong', title), text('span', times.length ? 'First update at ' + times[0] * 50 + ' ms' : 'No update'))
  box.append(head)
  if (!ticks) return box
  const strip = text('div', '')
  strip.className = 'marks'
  strip.style.gridTemplateColumns = 'repeat(' + ticks + ',minmax(0,1fr))'
  strip.setAttribute('role', 'img')
  strip.setAttribute('aria-label', times.length ? 'Seen at ' + times.map(t => t * 50).join(', ') + ' ms' : 'No fresh observation')
  for (let t = 1; t <= ticks; t++) {
    const bar = document.createElement('i')
    bar.title = (t * 50) + ' ms / ' + (times.includes(t) ? 'Seen' : 'Out of view')
    if (times.includes(t)) bar.className = t === times[0] ? 'first-seen' : 'seen'
    strip.append(bar)
  }
  const scale = text('div', '')
  scale.className = 'scale'
  scale.append(text('span', '50 ms'))
  if (ticks > 1) scale.append(text('span', (50 * ticks) + ' ms'))
  box.append(strip, scale)
  return box
}

function showChoices(data) {
  const choices = data.choices
  const box = $('swaps')
  box.replaceChildren()
  if (!choices) {
    $('shared-choice').textContent = 'No matching first kick choices with a fresh ball before the comparison ended.'
    return
  }
  const numbers = data.tracks.filter(newlyEarlier).map(p => label(p.id))
  const others = data.tracks.filter(p => !p.mate && !newlyEarlier(p) && p.difference !== 'same')
  $('shared-choice').textContent = numbers.length ?
    'The earlier group at the first choice includes ' + numbers.join(', ') + '.' :
    'No initially hidden rival seen on both paths came into view earlier with immediate access. The selected group is empty.'
  if (others.length) $('shared-choice').textContent += (others.length === 1 ?
    ' The only other rival with a different record is ' : ' The other rivals with different records are ') +
    others.map(p => label(p.id)).join(', ') + '.'
  const actions = { carry: 'Carry', shoot: 'Shoot', clear: 'Clear' }
  for (const [key, title] of [['waiting', 'After waiting'], ['selected', 'Earlier rivals only'],
    ['rest', 'Other rivals only'], ['all', 'All rivals'], ['immediate', 'Actual early choice']]) {
    const pick = choices[key]
    const action = pick.receiver ? 'Pass to ' + label(pick.receiver) : (actions[pick.action] || pick.action)
    const line = text('p', '')
    line.append(text('strong', title), text('span', action),
      text('span', 'Aim (' + pick.aim.x.toFixed(2) + ', ' + pick.aim.y.toFixed(2) + ') m / ' + pick.swing.toFixed(2) + ' m/s'))
    const base = choices.waiting
    if (pick.action !== base.action || pick.receiver !== base.receiver || pick.aim.x !== base.aim.x ||
        pick.aim.y !== base.aim.y || pick.swing !== base.swing) line.className = 'shift'
    box.append(line)
  }
}

function showSightings(row) {
  if (current !== row) identities(row)
  const data = row.sightings
  const menu = $('who')
  if ($('track').value) menu.value = $('track').value
  const p = data.tracks.find(item => item.id === menu.value)
  $('prior-id').disabled = menu.selectedIndex === 0
  $('next-id').disabled = menu.selectedIndex === menu.length - 1
  const state = p.initial === 0 ? 'in view at the start' : p.initial === null ? 'no initial memory' :
    'last seen ' + delay(p.initial) + ' before the start'
  $('status-at-start').textContent = label(p.id) + ' / ' + state
  const { ticks, stops } = data.window
  $('observations').replaceChildren(observationLine('Wait 250 ms', p.restricted, ticks),
    observationLine('Early access', p.full, ticks))
  const reasons = new Set(stops.map(s => s.endsWith('End') ? 'last live decision' :
    s.endsWith('Choice') ? 'first new choice' : 'movement changed'))
  $('shared-stop').textContent = 'Shared through ' + ticks * 50 + ' ms / ' + [...reasons].join(' / ') + '.'
  const prefix = p.initial === 0 ? 'Repeat sighting. ' : ''
  const result = ({ sight: 'The final records differed in age or presence.',
    motion: 'The last sighting was equally recent, but the estimated movement differed.',
    same: 'Both versions ended with matching records or no record.' })[p.difference]
  $('identity-note').replaceChildren(text('strong', prefix + timingLabel(p)),
    text('p', result + (newlyEarlier(p) ? ' This rival belongs to the earlier group.' : '')))
  showChoices(data)
}
