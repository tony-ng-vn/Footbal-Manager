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
