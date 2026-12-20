function intention(choice) {
  if (choice.receiver) return 'Pass to ' + label(choice.receiver)
  return choice.action === 'shoot' ? 'Shot' : 'Carry'
}

function executionCard(row, key) {
  const { choices, requests, impact, stop } = row.execution[key]
  const elapsed = tick => (tick - row.tick) * 50
  const time = tick => elapsed(tick) + ' ms'
  const when = impact ? 1000 * (impact.time - row.tick / 20) : null
  const card = document.createElement('article')
  const track = text('div', '')
  track.className = 'command-track'
  track.setAttribute('aria-hidden', 'true')
  const axis = text('div', '')
  axis.className = 'command-axis'
  for (const seconds of [0, 1, 2, 3]) axis.append(text('span', seconds + ' s'))
  card.append(text('h3', name[key]), track, axis)
  const details = text('div', '')
  details.className = 'reading'
  details.setAttribute('aria-live', 'polite')
  const menu = document.createElement('select')
  menu.setAttribute('aria-label', name[key] + ' choice')
  const field = text('label', 'Inspect a choice')
  field.append(menu)
  for (const [i, p] of choices.entries())
    menu.add(new Option((i + 1) + '. ' + time(p.tick) + ' / ' + intention(p), i))
  if (choices.length) card.append(field)
  card.append(details)
  const contact = impact?.powered ? choices.findIndex(c => c.tick === impact.origin) : -1
  const jump = text('button', '')
  if (choices.length > 1) {
    jump.onclick = () => {
      menu.selectedIndex = menu.selectedIndex === 0 ? (contact > 0 ? contact : choices.length - 1) : 0
      update()
    }
    card.append(jump)
  }

  function mark(kind, ms, active) {
    const dot = text('i', '')
    dot.className = kind + '-mark' + (active ? '' : ' dim')
    dot.style.left = 100 * ms / 3000 + '%'
    track.append(dot)
  }
  function update() {
    track.replaceChildren()
    const selected = choices[menu.selectedIndex]
    jump.textContent = menu.selectedIndex !== 0 ? 'Show first choice' :
      contact > 0 ? 'Show choice at strike' : 'Show last choice'
    const active = origin => selected && selected.tick === origin
    for (const p of choices) mark('decision', elapsed(p.tick), active(p.tick))
    for (const r of requests) mark('request', elapsed(r.tick), active(r.origin))
    if (impact) mark('impact', when, impact.powered && active(impact.origin))
    details.replaceChildren()
    if (!selected) details.append(text('strong', 'No new choice.'))
    else {
      const { tick, aim, swing } = selected
      const issued = requests.filter(r => active(r.origin))
      const next = choices[menu.selectedIndex + 1]
      details.append(text('strong', intention(selected) + ' at ' + time(tick)),
        text('p', 'Aim (' + aim.x.toFixed(2) + ', ' + aim.y.toFixed(2) + ') m. Planned swing ' + swing.toFixed(2) + ' m/s.'))
      if (!issued.length) details.append(text('p', 'No swing request for this choice.'))
      else {
        const timing = issued.map(r => elapsed(r.tick)).join(', ')
        details.append(text('p', 'Swing requested at ' + timing + ' ms.'))
      }
      if (next) details.append(text('p', 'Replaced at ' + time(next.tick) + ' by choice ' + (menu.selectedIndex + 2) + '.'))
    }
    if (!impact) details.append(text('p', endpoints[stop] + '. No qualifying strike.'))
    else {
      const owner = !impact.powered ? 'No active swing request' : contact < 0 ? 'An earlier plan' :
        'Choice ' + (contact + 1) + ' (' + intention(choices[contact]) + ')'
      details.append(text('p', owner + ' at the strike, ' + when.toFixed(3) + ' ms.'))
    }
  }
  menu.onchange = update
  update()
  return card
}

function liveExplanation(row) {
  const { parent, glance } = row.execution
  const first = row.choice
  if (!first) return 'The usual player made no new kick choice in this window.'
  if (!first.agreedBefore) return 'The players had already acted differently before the usual first choice.'
  const play = glance.choices[0]
  if (!play || play.tick !== parent.choices[0].tick) return 'The first choices did not line up in time.'
  const predicted = first.after
  if (play.action !== predicted.action || play.receiver !== predicted.receiver)
    return 'With only the defender records changed, the choice was ' + intention(predicted) +
      '. The complete glance led to ' + intention(play) + ' instead.'
  if (first.newAction && play.receiver) {
    const issued = glance.requests.some(r => r.origin === play.tick)
    if (!issued) return 'The new pass was chosen, but this choice never led to a swing request.'
    if (!glance.impact?.firstChoice) return 'The player asked to make this new pass. It did not reach a strike.'
    return 'The player chose the new pass, asked to swing and still had that choice at contact.'
  }
  return 'At the first decision, the full glance and the change to defender records alone led to the same action and target.'
}

function activePass(arm) {
  if (arm.stop !== 'pass' || !arm.impact.powered) return null
  return arm.choices.find(c => c.tick === arm.impact.origin)
}

function showExecution(row) {
  $('commands').replaceChildren(...modes.map(k => executionCard(row, k)))
  const note = $('execution-note')
  note.replaceChildren(text('strong', liveExplanation(row)))
  const a = activePass(row.execution.parent), b = activePass(row.execution.glance)
  if (!a || !b) return
  const targets = a.receiver === b.receiver ? 'Both strikes targeted ' + label(a.receiver) + '.' :
    'The intended teammate changed from ' + label(a.receiver) + ' to ' + label(b.receiver) + '.'
  note.append(text('p', targets + ' ' + explain(row)))
  if (modes.some(k => row.execution[k].impact.bootAtStart !== 0))
    note.append(text('p', 'A new request arrived while the foot still carried speed from a previous swing.'))
}

function executionExamples() {
  return [
    ['Earlier pass, new target', r => {
      const a = activePass(r.execution.parent), b = activePass(r.execution.glance)
      return a && b && a.receiver !== b.receiver && earlier(r) > 0
    }],
    ['Different live choice', r => r.choice?.newAction && r.choice.before.receiver &&
      r.execution.glance.choices[0]?.receiver],
    ['New pass, no swing', r => r.choice?.newAction && r.choice.after.receiver &&
      !r.execution.glance.requests.some(c => c.origin === r.execution.glance.choices[0]?.tick)],
    ['Request, no strike', r => r.choice?.newAction && r.choice.after.receiver &&
      r.execution.glance.requests.some(c => c.origin === r.execution.glance.choices[0]?.tick) && !r.execution.glance.impact],
    ['Later request', r => r.parent.request !== null && r.glance.request !== null && r.glance.request > r.parent.request],
    ['Same target again', r => modes.some(k => activePass(r.execution[k]) &&
      r.execution[k].choices.filter(p => p.receiver === activePass(r.execution[k]).receiver).length > 1)],
    ['Same target, new aim', r => {
      const a = activePass(r.execution.parent), b = activePass(r.execution.glance)
      return a && b && a.receiver === b.receiver && (a.aim.x !== b.aim.x || a.aim.y !== b.aim.y)
    }],
  ]
}
