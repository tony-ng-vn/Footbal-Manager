const $ = id => document.getElementById(id)
const node = (tag, value = '', style = '') => {
  const item = document.createElement(tag)
  item.textContent = value
  if (style) item.className = style
  return item
}
const player = id => id ? id.replace('home-', 'Home ').replace('away-', 'Away ') : 'unknown teammate'
const ms = value => value == null ? 'None' : Number(value.toFixed(3)).toLocaleString('en-US', { maximumFractionDigits: 3 }) + ' ms'
const action = kick => kick ? kick.action === 'pass' ? 'Pass to ' + player(kick.receiver) :
  kick.action === 'carry' ? 'Carry' : 'Shoot' : 'No choice'
const issued = (a, time) => a.choices.find(c => c.tick === time)
const request = a => a.requests.find(c => c.action === 'pass')
const target = a => a.impact?.powered ? issued(a, a.impact.origin)?.receiver : null
const stop = { pass: 'No direct reception', other: 'Another player intervened', whistle: 'Play stopped',
  shared: 'Simultaneous contact', differentKick: 'A different kick', timeout: 'Time ran out' }
let group = 'earlier'

function path(row, title, { arm, observed: result, lastCommand }) {
  const item = node('div', '', 'path')
  const head = node('div', '', 'path-head')
  const body = node('div', '', 'path-body')
  const info = node('div', '', 'metrics')
  const line = node('div', '', 'route')
  line.setAttribute('aria-hidden', 'true')
  const choice = arm.choices[0]
  head.append(node('strong', title), node('small', result.direct ? 'Received by ' + player(result.direct) : stop[arm.stop]))
  function entry(label, t, type) {
    const cell = node('div')
    cell.append(node('small', label), node('strong', ms(t)))
    info.append(cell)
    if (t != null) {
      const marker = node('i', '', type)
      marker.style.setProperty('--position', t / 3000)
      marker.title = label + ' / ' + ms(t)
      line.append(marker)
    }
  }
  entry(action(choice), choice ? (choice.tick - row.tick) * 50 : null, 'choice')
  entry(result.request == null ? 'Pass request' : 'Ask for ' + player(issued(arm, request(arm)?.origin)?.receiver),
    result.request == null ? null : result.request * 1000, 'request')
  entry(result.strike == null ? 'Pass strike' : 'Kick to ' + player(target(arm)),
    result.strike == null ? null : result.strike * 1000, 'strike')
  body.append(info, line)
  item.append(head, body)
  $('paths').append(item)

  const detail = node('article')
  detail.append(node('h3', title))
  for (const pick of arm.choices) {
    detail.append(node('p', ms(50 * (pick.tick - row.tick)) + ' / ' + action(pick) +
      ' / Aim (' + pick.aim.x.toFixed(2) + ', ' + pick.aim.y.toFixed(2) + ') m / ' + pick.swing.toFixed(2) + ' m/s'))
    const candidates = pick.candidates.map(player)
    detail.append(node('small', candidates.length ? 'Eligible teammates / ' + candidates.join(', ') : 'No eligible teammate.'))
  }
  if (!choice) detail.append(node('p', 'No new kick choice.'))
  const { action: kind, target: aim, facing, swing } = lastCommand
  detail.append(node('p', 'Last live command at ' + ms(50 * (arm.last - row.tick)) + ' / ' + kind +
    ' / Move to (' + aim.x.toFixed(2) + ', ' + aim.y.toFixed(2) + ') m / Face ' + facing.toFixed(3) +
    ' rad / Swing ' + swing.toFixed(2) + ' m/s.'))
  $('decisions').append(detail)
}

function explain(full, trial) {
  if (full === trial) return 'No matching rival here. Both rows use the original play.'
  const a = full.observed, b = trial.observed
  const text = []
  if (a.request !== b.request) {
    if (a.request === null) text.push('Only the receiver missing updates asked to pass.')
    else if (b.request === null) text.push('Only the receiver with all observations asked to pass.')
    else text.push('With the original glance the first request came ' + ms(1000 * Math.abs(a.request - b.request)) +
      (a.request < b.request ? ' earlier.' : ' later.'))
  } else text.push(a.request === null ? 'Neither receiver asked to pass.' : 'Both first requested a pass at ' + ms(a.request * 1000) + '.')
  if (a.strike != null && b.strike != null) {
    const changed = target(full.arm) && target(trial.arm) && target(full.arm) !== target(trial.arm)
    if (a.strike === b.strike) text.push('The pass left at the same instant.')
    else text.push('The original strike came ' + ms(1000 * Math.abs(a.strike - b.strike)) +
      (a.strike < b.strike ? ' earlier.' : ' later.'))
    if (changed) text.push('The intended teammates differed.')
  } else if (a.strike !== b.strike) text.push(a.strike == null ? 'Only the altered pass was struck.' : 'Only the original pass was struck.')
  else text.push('Neither path produced a pass strike.')
  if (full.arm.choices[0] && trial.arm.choices[0]) {
    const lost = full.arm.choices[0].candidates.filter(id => !trial.arm.choices[0].candidates.includes(id))
    if (lost.length) text.push('Withholding updates removed ' + lost.map(player).join(', ') + ' from the first set of options.')
  }
  return text.join(' ')
}

function historyOf(trial) {
  const list = $('skipped')
  list.replaceChildren()
  if (!trial.reads.length) list.append(node('p', 'No updates were withheld.'))
  for (const record of trial.reads) {
    const item = node('div', '', 'sample')
    item.append(node('b', player(record.id)), node('span', (record.group === 'earlier' ? 'Seen sooner' : 'Early only') +
      ' / Withheld at'))
    if (record.skipped.length) for (const t of record.skipped) item.append(node('i', ms(t * 50)))
    else item.append(node('i', 'No actual updates'))
    item.append(node('em', record.next === null ? 'No later update in time' : 'Next seen at ' + ms(record.next * 50)))
    list.append(item)
  }
  const { remaining: { offset, sight, motion }, split } = trial
  let comparison = split != null ? 'Movement first changed at ' + ms(split * 50) + '.' :
    'The movement commands matched while the opportunity was live.'
  comparison += ' At the last shared view (' + ms(offset * 50) + '), '
  if (!sight.length && !motion.length) comparison += 'all opponent records matched.'
  else {
    const parts = []
    if (sight.length) parts.push('the age or presence of ' + sight.map(player).join(', ') + ' differed')
    if (motion.length) parts.push('the velocity estimate for ' + motion.map(player).join(', ') + ' differed')
    comparison += parts.join(' and ') + '.'
  }
  $('comparison').textContent = comparison
}

function show() {
  const index = $('case-id').selectedIndex
  const row = cases[index]
  const { control, trials } = row
  const alternative = trials[group] ?? (group === 'both' ? trials.earlier ?? trials.exclusive : null) ?? control
  $('previous').disabled = index === 0
  $('next').disabled = index === cases.length - 1
  $('context').textContent = player(row.player) + ' / Seed ' + row.seed + ' / Press ' + row.press + ' / Tick ' + row.tick
  document.querySelectorAll('[data-group]').forEach(b => b.setAttribute('aria-pressed', String(group === b.dataset.group)))
  $('paths').replaceChildren()
  $('decisions').replaceChildren()
  path(row, 'Original glance', control)
  path(row, alternative === control ? 'Same control' : 'Updates withheld', alternative)
  $('outcome').textContent = explain(control, alternative)
  historyOf(alternative)
}

cases.forEach((row, i) => {
  $('case-id').add(new Option((i + 1) + ' / ' + player(row.player) + ' / ' + row.seed + ' / ' + row.press, i))
})
function openCase(index, mode = group) {
  group = mode
  $('case-id').selectedIndex = index
  show()
}
$('case-id').onchange = show
$('previous').onclick = () => openCase($('case-id').selectedIndex - 1)
$('next').onclick = () => openCase($('case-id').selectedIndex + 1)
document.querySelectorAll('[data-group]').forEach(b => b.onclick = () => openCase($('case-id').selectedIndex, b.dataset.group))

function example(title, test, mode) {
  const index = cases.findIndex(test)
  if (index === -1) return
  const jump = node('button', title)
  jump.type = 'button'
  jump.onclick = () => openCase(index, mode)
  $('examples').append(jump)
}

const switchCase = r => r.trials.exclusive && r.control.observed.request !== r.trials.exclusive.observed.request
example('Changed pass', switchCase, 'exclusive')
example('Same pass', r => r.trials.earlier && r.control.observed.strike !== null, 'earlier')
example('Direct reception', r => r.control.observed.direct, 'exclusive')
example('Lost option', r => r.trials.exclusive && r.control.arm.choices[0]?.candidates.length >
  r.trials.exclusive.arm.choices[0]?.candidates.length, 'exclusive')
example('Movement', r => r.trials.exclusive?.split != null && r.control.observed.request === null, 'exclusive')
openCase(cases.findIndex(switchCase), 'exclusive')
