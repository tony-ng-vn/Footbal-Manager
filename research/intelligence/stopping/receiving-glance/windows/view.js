function windowExamples() {
  const temporary = r => r.cuts?.find(c => c.late.pick.receiver)
  return [
    ['Either part works', r => r.choice?.newAction && r.cuts?.[5]?.early.pick.receiver &&
      ['early', 'late'].every(k => r.cuts[5][k].pick.receiver === r.choice.after.receiver),
      () => $('marks').querySelector('[value="250"]').click()],
    ['Temporary pass', r => r.cuts?.length && !r.choice.before.receiver && !r.choice.after.receiver && temporary(r),
      r => {
        $('boundary').value = temporary(r).ms
        $('boundary').dispatchEvent(new Event('input'))
      }],
  ]
}

function strip(cuts, key, title) {
  const row = document.createElement('div')
  row.className = 'strip'
  for (const c of cuts) {
    const p = c[key].pick
    const cell = text('i', '')
    cell.className = p.action
    cell.title = c.ms + ' ms / ' + (p.receiver ? 'Pass to ' + label(p.receiver) : 'Carry')
    row.append(cell)
  }
  $('strips').append(text('small', title), row)
  return row
}

function half(title, part) {
  const card = pick(title, part.pick)
  const { sight, motion } = part.fromUsual
  if (!sight.length && !motion.length) card.append(text('p', 'Defender records match the usual gaze.'))
  if (sight.length) card.append(text('p', 'Compared with usual gaze, the last sighting differs for opponents (' +
    list(sight) + ').'))
  if (motion.length) card.append(text('p', 'Compared with usual gaze, motion alone differs for (' + list(motion) + ').'))
  if (!part.toFull.sight.length && part.toFull.motion.length)
    card.append(text('p', 'Last sightings match the full glance. Motion still differs for (' +
      list(part.toFull.motion) + ').'))
  return card
}

function matches(a, b) {
  return a.action === b.action && a.receiver === b.receiver
}

function verdict({ before, after }, { early, late }) {
  const a = matches(early.pick, after), b = matches(late.pick, after)
  if (matches(before, after)) return a && b ? 'The action and target stayed the same in all four versions.' :
    'A partial update changed the choice even though the two complete views agreed.'
  if (a && b) return 'Either part alone reproduced the switch.'
  if (a) return 'Only the early part reproduced the switch on its own.'
  if (b) return 'Only the late part reproduced the switch on its own.'
  return 'Neither part reproduced the switch on its own.'
}

function showWindows({ player, choice, cuts }) {
  $('intervals').hidden = !cuts?.length
  if (!cuts?.length) {
    $('split-info').textContent = cuts ? 'The earlier intentions already differed, so we excluded this choice.' :
      'There was no new kick choice to compare.'
    return
  }
  const end = choice.ms
  const action = p => p.receiver ? 'pass to ' + label(p.receiver) : 'carry'
  $('split-info').textContent = 'At ' + end + ' ms, ' + label(player) + ' chose to ' + action(choice.before) +
    ' with the usual gaze. With defender updates throughout, the same player chose to ' + action(choice.after) + '.'
  const slider = $('boundary')
  slider.max = end
  slider.value = Math.min(250, end)
  $('deadline').textContent = 'Choice at ' + end + ' ms'
  $('strips').replaceChildren()
  const early = strip(cuts, 'early', 'Inside glance through the split')
  const late = strip(cuts, 'late', 'Inside glance after the split')
  const buttons = $('marks').querySelectorAll('button[value]')
  const changes = cuts.filter((c, i) => i && ['early', 'late'].some(k => !matches(c[k].pick, cuts[i - 1][k].pick)))
  const jump = $('change')
  jump.onclick = () => { slider.value = jump.dataset.ms; update() }
  function update() {
    const index = slider.valueAsNumber / 50
    const sample = cuts[index]
    const time = sample.ms + ' ms'
    $('readout').value = 'Split at ' + time
    slider.setAttribute('aria-valuetext', time)
    const next = changes.find(c => c.ms > sample.ms) ?? changes[0]
    jump.hidden = !next || next === sample
    if (!jump.hidden) {
      jump.dataset.ms = next.ms
      jump.textContent = 'Change at ' + next.ms + ' ms'
    }
    for (const button of buttons) button.setAttribute('aria-pressed', button.value === slider.value)
    for (const row of [early, late]) {
      row.querySelector('.selected')?.classList.remove('selected')
      row.children[index].classList.add('selected')
    }
    $('halves').replaceChildren(half('Through ' + time, sample.early), half('After ' + time, sample.late))
    $('verdict').textContent = sample.ms === 0 ? 'At the start, the early part has no observations.' :
      sample.ms === end ? 'The choice has been made. There are no later observations.' : verdict(choice, sample)
  }
  for (const button of buttons) {
    button.disabled = Number(button.value) > end
    button.onclick = () => { slider.value = button.value; update() }
  }
  slider.oninput = update
  update()
}
