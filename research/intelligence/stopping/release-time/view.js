const $ = id => document.getElementById(id)
const ms = n => n.toFixed(1) + ' ms'
const speed = n => n.toFixed(2) + ' m/s'
const element = (name, value) => {
  const el = document.createElement(name)
  if (value !== undefined) el.textContent = value
  return el
}

function bar(title, value, scale, tone) {
  const row = element('div')
  row.className = 'bar ' + tone
  const track = element('span')
  if (value !== null) {
    const fill = element('i')
    fill.style.width = 100 * value / scale + '%'
    track.append(fill)
  }
  row.append(element('span', title), track, element('b', value === null ? 'Absent' : ms(value)))
  return row
}

function comparison(key, { cases, covered, errors, elapsed }) {
  const box = element('div')
  const original = key === 'choice'
  const predicted = original ? elapsed.estimatedMs : elapsed.revisedMs
  const actual = original ? elapsed.releaseMs : elapsed.strikeMs
  box.append(element('h3', original ? 'From the choice' : 'From the swing request'),
    element('small', cases + ' uninterrupted strikes across ' + covered + ' openings'),
    element('p', ms(predicted) + ' predicted on average. The ball left after ' + ms(actual) + '.'),
    bar('Preparation', errors.absolute, 600, 'estimate'), bar('Fixed 250 ms', errors.fixed, 600, 'fixed'))
  return box
}

// Match the frozen pilot's 20 Hz clock and its 13 m outlet boundary.
const groups = {
  shortPressured: r => groups.short(r) && groups.pressured(r),
  longPressured: r => !groups.short(r) && groups.pressured(r),
  short: r => r.metres <= 13,
  pressured: r => r.pressure > 0,
  all: () => true,
}
const delay = r => r.clean && r.contact.time - r.choice / 20 - r.estimated
const outcomes = {
  any: () => true,
  late: r => delay(r) > 1e-8,
  early: r => delay(r) < -1e-8,
  held: r => !r.contact && r.plant !== null,
  none: r => !r.contact && r.plant === null,
}
const reasons = {
  pass: 'The passer struck the ball.',
  timeout: 'One second passed without a qualifying strike.',
  control: 'Another player controlled the ball first.',
  otherStrike: 'Another player struck first.',
  differentKick: 'The player struck with a different action.',
}

let examples = []
function inspect() {
  const index = Number($('seek').value) - 1
  $('position').textContent = (examples.length ? index + 1 : 0) + ' of ' + examples.length
  $('back').disabled = index <= 0
  $('next').disabled = index + 1 >= examples.length
  const row = examples[index]
  $('timeline').replaceChildren()
  if (!row) {
    $('example').textContent = 'No request matched these filters.'
    for (const id of ['context', 'outcomeText', 'power']) $(id).textContent = ''
    return
  }
  const { tick, choice, player, estimated, revised, plant, seed, contact } = row
  const approach = (tick - choice) * 50
  const release = contact ? (contact.time - choice / 20) * 1000 : null
  const aligned = plant === null ? null : (plant - choice / 20) * 1000
  const scale = Math.ceil(Math.max(1000, estimated * 1000, approach + revised * 1000, aligned, release) / 250) * 250
  $('example').textContent = reasons[row.stop]
  $('context').textContent = 'Seed ' + seed + ' / ' + player + ' / Choice at ' + (choice / 20).toFixed(2) +
    ' s / Request at ' + (tick / 20).toFixed(2) + ' s / ' + row.metres.toFixed(1) + ' m aim / Pressure ' +
    row.pressure.toFixed(3)
  $('timeline').append(
    bar('Swing request', approach, scale, 'event'),
    bar('First aligned plant', aligned, scale, 'event'),
    bar('Pass strike', release, scale, 'event'),
    bar('Choice prediction', estimated * 1000, scale, 'estimate'),
    bar('Updated prediction', approach + revised * 1000, scale, 'estimate'))
  const scope = row.clean ? 'Both timing comparisons include this strike.' :
    row.requestClean ? 'An interruption during the approach excludes this strike from the choice comparison.' :
      'This request counts only toward coverage.'
  const ended = contact && !contact.held
  const reason = ended ? 'This request ended before the strike. ' :
    row.first?.kind === 'touch' ? 'A passive touch came first. ' : ''
  $('outcomeText').textContent = (row.initial ? 'First request. ' : 'Repeat request. ') + reason + scope
  let power = 'Requested boot speed ' + speed(row.swing) + '.'
  if (contact?.stroke) power += (ended ? ' At the later strike the boot reached ' : ' The boot reached ') +
    speed(contact.stroke.swing) + '.'
  if (contact) power += ' The ball left at ' + speed(contact.speed) + '.'
  $('power').textContent = power
}

function filter() {
  const press = $('press').value
  const group = $('group').value
  const { attempts, requests, hits, misses, choice, request } = presses[press][group]
  const eligible = rows.filter(r => r.press === Number(press) && groups[group](r))
  if (eligible.length !== requests || eligible.filter(r => r.contact).length !== hits.cases)
    throw new Error('The displayed requests differ from the pilot.')
  $('coverage').replaceChildren(
    element('strong', hits.cases + ' of ' + requests + ' requests had a pass strike.'),
    element('p', misses.planted + ' of ' + misses.cases + ' misses reached an aligned plant.'),
    element('p', attempts.noRequest + ' of ' + attempts.choices + ' choices led to no request within a second.'))
  $('clocks').replaceChildren(comparison('choice', choice), comparison('request', request))
  $('stages').replaceChildren(...[hits, misses].map(g => {
    const label = g.struck ? 'With a pass strike' : 'Without a pass strike'
    const block = element('div')
    block.append(element('strong', label + ' (' + g.cases + ')'),
      element('p', ms(g.approachMs) + ' on the approach. ' + g.planted +
        ' requests reached a plant after ' + ms(g.plantMs) + ' on average.'),
      element('p', g.struck ? 'Strikes came ' + ms(g.strikeMs) + ' after the request.' : 'No release time to measure.'))
    return block
  }))
  examples = eligible.filter(outcomes[$('outcome').value])
  $('seek').max = Math.max(1, examples.length)
  $('seek').disabled = examples.length < 2
  $('seek').value = 1
  inspect()
}

for (const id of ['press', 'group', 'outcome']) $(id).addEventListener('change', filter)
$('seek').addEventListener('input', inspect)
$('back').onclick = () => { $('seek').stepDown(); inspect() }
$('next').onclick = () => { $('seek').stepUp(); inspect() }
filter()
