function sameCarry(a, b) {
  return a.swing === b.swing && a.aim.x === b.aim.x && a.aim.y === b.aim.y
}

function scoreExamples() {
  const switched = r => r.scores && r.choice.newAction
  const both = (r, sign) => {
    if (!switched(r)) return false
    const [a, b] = r.scores
    const id = r.choice.before.receiver ?? r.choice.after.receiver
    return sign * (b.passes[id].utility - a.passes[id].utility) > 0 &&
      sign * (b.carry.utility - a.carry.utility) > 0
  }
  return [
    ['Carry to pass', r => switched(r) && r.choice.after.receiver &&
      sameCarry(r.scores[0].carry.kick, r.scores[1].carry.kick)],
    ['Both improve', r => both(r, 1)],
    ['Both decline', r => both(r, -1)],
    ['New top pass', r => r.scores && !r.scores[0].passes[r.scores[1].best]],
  ]
}

function scoreBoard(title, menu, id, scale) {
  const { carry, passes, best } = menu
  const pass = passes[id]
  const box = document.createElement('article')
  box.append(text('h3', title))
  const grid = document.createElement('table')
  grid.setAttribute('aria-label', title)
  const head = grid.createTHead().insertRow()
  for (const name of ['Score terms', 'Pass', 'Carry']) {
    const cell = text('th', name)
    cell.scope = 'col'
    head.append(cell)
  }
  const body = grid.createTBody()
  for (const [term, value] of [['Benefit', b => b.benefit], ['Preparation', b => b.cost],
    ['Route cost', b => 5 * b.risk], ['Score', b => b.utility]]) {
    const row = body.insertRow()
    const key = text('th', term)
    key.scope = 'row'
    row.append(key)
    for (const option of [pass, carry]) row.insertCell().textContent = option ? value(option).toFixed(3) : 'N/A'
  }
  box.append(grid)
  if (pass) {
    const delta = pass.utility - carry.utility
    const track = text('div', '')
    track.className = 'advantage'
    track.setAttribute('aria-hidden', 'true')
    const ink = text('i', '')
    ink.style.width = Math.abs(delta) * 50 / scale + '%'
    ink.className = delta < 0 ? 'carry-lead' : 'pass-lead'
    track.append(ink)
    box.append(track, text('strong', delta === 0 ? 'Tied scores.' :
      (delta > 0 ? 'Pass' : 'Carry') + ' leads by ' + Math.abs(delta).toFixed(3) + '.'))
  } else box.append(text('strong', 'This pass was unavailable.'))
  box.append(text('p', 'Best pass to ' + label(best) + '. The carry calls for a boot speed of ' +
    carry.kick.swing.toFixed(1) + ' m/s.'))
  return box
}

function showScores(menus) {
  $('prices').hidden = !menus
  const outlet = $('outlet')
  outlet.replaceChildren()
  if (!menus) return
  const [a, b] = menus
  const ids = [...new Set(menus.flatMap(m => Object.keys(m.passes)))]
  for (const id of ids.sort((x, y) => number(x) - number(y))) {
    const suffix = !a.passes[id] ? ' (added)' : !b.passes[id] ? ' (lost)' : ''
    outlet.add(new Option(label(id) + suffix, id))
  }
  outlet.value = b.best
  outlet.onchange = () => {
    const id = outlet.value
    const margin = m => m.passes[id] ? Math.abs(m.passes[id].utility - m.carry.utility) : 0
    const scale = Math.max(1, margin(a), margin(b))
    $('boards').replaceChildren(scoreBoard('Usual observations', a, id, scale),
      scoreBoard('Defender records from the glance', b, id, scale))
    function shift(name, x, y) {
      if (!x || !y) return 'This pass was eligible in only one view.'
      const gap = y.utility - x.utility
      return name + (gap === 0 ? ' stayed the same.' :
        (gap > 0 ? ' rose by ' : ' fell by ') + Math.abs(gap).toFixed(3) + '.')
    }
    $('balance').replaceChildren(text('strong', shift('The pass score', a.passes[id], b.passes[id])),
      text('p', shift('The best carry score', a.carry, b.carry) +
        (sameCarry(a.carry.kick, b.carry.kick) ? ' The carry kept its aim and swing.' :
          ' The best carry changed aim or swing.')))
  }
  outlet.onchange()
}
