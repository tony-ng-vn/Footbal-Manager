function activeTarget(path) {
  const { stop, choices, impact } = path.arm
  if (stop !== 'pass' || !impact?.powered) return null
  return choices.find(c => c.tick === impact.origin)?.receiver ?? null
}

function explainAccess(row) {
  const { parent, glance } = row
  const old = row.usual.strike === null ? 'The usual player had no pass strike.' :
    'The usual player struck a pass at ' + delay(row.usual.strike) + '.'
  if (parent.strike === null || glance.strike === null) {
    const result = parent.strike !== null ? 'Only the waiting player struck a pass.' :
      glance.strike !== null ? 'Only the player with early access struck a pass.' :
      'Neither player struck a pass in the window.'
    return result + ' ' + old
  }
  const a = activeTarget(row.access.parent), b = activeTarget(row.access.glance)
  const change = 1000 * (glance.strike - parent.strike)
  let result = Math.abs(change) < .00001 ? 'Both versions struck at the same time.' :
    'The ball left ' + Math.abs(change).toFixed(3) + ' ms ' + (change < 0 ? 'earlier' : 'later') + ' with early access.'
  if (a && b) result += a === b ? ' Both aimed for ' + label(a) + '.' :
    ' Waiting targeted ' + label(a) + ' and early access targeted ' + label(b) + '.'
  return result + ' ' + old
}

function reading(row, key, position) {
  const { arm, offers, look, split } = row.access[key]
  const tick = row.tick + position
  const offer = offers.find(o => o.tick === tick)
  const card = document.createElement('article')
  const status = text('p', '')
  status.className = 'event'
  if (tick > arm.last) status.textContent = 'Window closed. ' + endpoints[arm.stop] + '.'
  else if (offer) status.textContent = offer.allowed ?
    'Asks to look inside. The next view can change in 50 ms.' :
    'The player would look inside here. This request is blocked.'
  else status.textContent = 'No request for an inside glance at this instant.'
  const strip = text('div', ''), scale = text('div', '')
  strip.className = 'strip'
  scale.className = 'scale'
  strip.setAttribute('aria-hidden', 'true')
  const slots = Array.from({ length: 61 }, (_, k) => {
    const bar = text('i', '')
    if (row.tick + k > arm.last) bar.className = 'closed'
    return bar
  })
  for (const o of offers) slots[o.tick - row.tick].className = o.allowed ? 'accepted' : 'withheld'
  slots[position].classList.add('cursor')
  strip.append(...slots)
  for (const t of [0, 1, 2, 3]) scale.append(text('span', t + ' s'))
  card.append(text('h3', name[key]), strip, scale, status)
  const facts = document.createElement('dl')
  const mark = t => t == null ? 'None' : t * 50 + ' ms'
  const first = arm.choices[0]
  const choice = first ? (first.receiver ? 'Pass to ' + label(first.receiver) : first.action === 'shoot' ? 'Shot' : 'Carry') :
    'No new kick choice'
  for (const [title, value] of [
    ['First glance request', look.request],
    ['First different gaze', look.turn],
    ['Defenders in view changed', look.rivals],
    ['Teammates in view changed', look.mates],
    ['Different movement', split],
    ['First kick choice', first && first.tick - row.tick],
  ]) {
    const reading = text('dd', mark(value))
    if (position === value) reading.className = 'current-instant'
    facts.append(text('dt', title), reading)
  }
  const recipient = activeTarget(row.access[key])
  const detail = recipient && first?.receiver === recipient ?
    'Initial choice and strike both aimed for ' + label(recipient) + '.' :
    choice + '.' + (recipient ? ' At contact the target was ' + label(recipient) + '.' : '')
  card.append(facts, text('p', detail))
  return card
}

function showAccess(row) {
  const { look, arm } = row.access.parent
  const slider = $('instant')
  function showTime(t) {
    slider.value = t
    const i = Number(slider.value)
    slider.setAttribute('aria-valuetext', i * 50 + ' ms')
    $('elapsed').value = i * 50 + ' ms'
    $('earlier-step').disabled = !i
    $('later-step').disabled = i === 60
    $('readings').replaceChildren(...modes.map(k => reading(row, k, i)))
  }
  $('initial').onclick = () => showTime(0)
  $('permitted').onclick = () => showTime(5)
  $('following').onclick = () => showTime(6)
  $('rivals').disabled = look.rivals === null
  $('rivals').onclick = () => showTime(look.rivals)
  $('earlier-step').onclick = () => showTime(Number(slider.value) - 1)
  $('later-step').onclick = () => showTime(Number(slider.value) + 1)
  slider.oninput = () => showTime(slider.value)
  const note = look.request === null ? 'After waiting, the receiver made no inside glance request before this opportunity ended.' :
    'After waiting, the player first asked to look inside at ' + look.request * 50 + ' ms.'
  const timing = !arm.choices.length ? 'The waiting player made no new kick choice.' :
    look.request === null ? 'There was no delayed look to inform the first kick choice.' :
    look.beforeChoice ? 'That request came before the first kick choice.' :
    'That was too late to inform the first kick choice.'
  $('opportunity').replaceChildren(text('strong', note), text('p', timing))
  showTime(5)
}

function accessExamples() {
  return [
    ['Same pass timing', r => {
      const a = r.access.parent, b = r.access.glance
      return activeTarget(a) && activeTarget(a) === activeTarget(b) &&
        a.look.rivalsByChoice && b.look.rivalsByChoice && b.look.rivals < a.look.rivals &&
        r.parent.request === r.glance.request && r.parent.strike === r.glance.strike
    }],
    ['No later look', r => r.access.parent.look.request === null],
    ['Asked at 250 ms', r => r.access.parent.look.request === 5],
    ['Asked later', r => r.access.parent.look.request > 5],
    ['Changed target', r => {
      const a = activeTarget(r.access.parent), b = activeTarget(r.access.glance)
      return a && b && a !== b
    }],
    ['Earlier request', r => r.parent.request !== null && r.glance.request !== null && r.glance.request < r.parent.request],
    ['Later request', r => r.parent.request !== null && r.glance.request !== null && r.glance.request > r.parent.request],
    ['Extra strike', r => r.parent.strike === null && r.glance.strike !== null],
    ['Lost strike', r => r.parent.strike !== null && r.glance.strike === null],
    ['Lost request', r => r.parent.request !== null && r.glance.request === null && r.parent.strike === null],
    ['Direct reception', r => r.glance.direct || r.parent.direct],
  ].filter(([, matches]) => cases.some(matches))
}
