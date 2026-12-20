const byId = id => document.getElementById(id)
const names = { remember: 'Remember', current: 'Current' }
const results = {
  direct: 'Teammate controlled the pass directly.', intercepted: 'The other team took control.',
  unresolved: 'Pass without timely control.', retained: 'The passer kept the ball.',
  recovery: 'A teammate recovered the ball.', noKick: 'No strike before the chance closed.',
  lost: 'An opponent intervened first.', other: 'A teammate intervened first.'
}
const color = { own: '#caff83', rival: '#ffa192', aim: '#bfeaff' }
const pitch = 'http://www.w3.org/2000/svg'
const select = byId('example'), range = byId('frame')
let privateView = true

function shape(parent, name, attrs, text) {
  const node = document.createElementNS(pitch, name)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  if (text !== undefined) node.textContent = text
  parent.append(node)
  return node
}

function field(name, play, frame) {
  const { view, plan } = play
  const svg = document.createElementNS(pitch, 'svg')
  svg.setAttribute('viewBox', '-336 -236 672 472')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', names[name] + (privateView ? ' release inputs' : ' actual positions'))
  const marks = shape(svg, 'g', { fill: 'none', stroke: '#9aceb095', 'stroke-width': 2 })
  shape(marks, 'rect', { x: -320, y: -220, width: 640, height: 440 })
  shape(marks, 'path', { d: 'M0 -220V220 M-320 -40h-10v80h10 M320 -40h10v80h-10' })
  const ball = privateView ? [view.ball.x, view.ball.y] : frame.ball
  if (privateView) {
    const x = 20 * plan.aim.x, y = 20 * plan.aim.y
    const guide = shape(svg, 'g', { stroke: color.aim, 'stroke-width': 2 })
    shape(guide, 'line', { x1: 20 * ball[0], y1: 20 * ball[1], x2: x, y2: y, 'stroke-dasharray': '6 7' })
    shape(guide, 'path', { d: 'M' + (x - 9) + ' ' + y + 'h18m-9 -9v18' })
  }
  const runners = privateView ? [view.self, ...view.others] :
    play.ids.map((id, i) => ({ ...id, x: frame.players[i][0], y: frame.players[i][1] }))
  const visible = runners.filter(p => !privateView || name === 'remember' || p.team === view.self.team || !p.age)
  for (const p of visible) {
    const own = p.team === view.self.team
    const marker = shape(svg, 'g', { transform: 'translate(' + p.x * 20 + ' ' + p.y * 20 + ')' })
    const fill = own ? color.own : color.rival
    if (p.id === view.self.id) shape(marker, 'circle', { r: 18, fill: 'none', stroke: fill, 'stroke-width': 2 })
    shape(marker, 'circle', { r: 12, fill: p.age ? '#091411' : fill, stroke: p.age ? fill : '#091411',
      'stroke-dasharray': p.age ? '5 3' : 'none', 'stroke-width': 2 })
    // Keep the point at its measured location. Separate labels in a crowd.
    const near = visible.find(q => p !== q && Math.hypot(q.x - p.x, q.y - p.y) < 1.3)
    if (near) {
      const side = p.x < near.x || p.x === near.x && p.y < near.y ? -1 : 1
      const x = Math.max(-320 - 20 * p.x, Math.min(320 - 20 * p.x, side * 28))
      const y = (p.y < 0 ? 1 : -1) * (Math.abs(x) < 20 ? 30 : 13)
      shape(marker, 'text', { x, y: y + 6, fill, stroke: '#091411', 'paint-order': 'stroke', 'stroke-width': 5 }, p.number)
    } else shape(marker, 'text', { y: 6, fill: p.age ? fill : '#091411' }, p.number)
  }
  shape(svg, 'circle', { cx: 20 * ball[0], cy: 20 * ball[1], r: 6, stroke: '#0c2220', 'stroke-width': 2, fill: 'white' })
  return svg
}

function display(input, step) {
  const play = plays[Number(select.value)]
  const end = play.remember.frames.length - 1
  const i = Math.min(end, Math.max(0, step))
  privateView = input
  const earlier = play.view.others.filter(p => p.team !== play.view.self.team && p.age > 0)
  const sightings = earlier.map(p => 'Opponent #' + p.number + ' last seen ' + Math.round(p.age * 1000) + ' ms ago')
  byId('cue').textContent = 'Seed ' + play.seed + '. Passer #' + play.view.self.number + '. ' + sightings.join(', ') + '.'
  byId('timeline').hidden = input
  byId('input').setAttribute('aria-pressed', String(input))
  byId('pitch').setAttribute('aria-pressed', String(!input))
  range.max = end
  range.value = i
  byId('clock').textContent = '+' + Math.round(1000 * i / play.hz) + ' ms'
  byId('previous').disabled = i === 0
  byId('next').disabled = i === end
  byId('fields').replaceChildren()
  for (const [key, label] of Object.entries(names)) {
    const data = play[key], fig = document.createElement('figure')
    const title = document.createElement('strong'), text = document.createElement('p')
    title.textContent = label + (data.choice === 'go' ? ' starts now' : ' waits 50 ms')
    const diff = data.now - data.wait
    text.textContent = input ? 'Start score minus wait score is ' + (diff ? diff.toPrecision(3) : '0') + '.' :
      'Prepared swing speed is ' + data.frames[i].boot.swing.toFixed(2) + ' m/s.'
    const outcome = document.createElement('p')
    const strike = data.pass ? 'Pass struck at +' + Math.round(1000 * (data.pass.time - play.tick / play.hz)) +
      ' ms. Ball exit speed was ' + data.pass.speed.toFixed(2) + ' m/s. ' : ''
    outcome.textContent = input ? (diff >= 0 ? 'A nonnegative difference favors starting.' : 'A negative difference favors waiting.') :
      strike + (results[data.outcome] || 'The first strike was for a different action.')
    fig.append(title, text, field(key, play, data.frames[i]), outcome)
    byId('fields').append(fig)
  }
  byId('legend').textContent = input ?
    'Dashed circles are remembered players. The blue line shows the shared proposal. Both versions count the same rival tracks.' :
    'These are recorded positions, including players out of sight. Each step advances 50 ms. Strike times use finer contact samples.'
}
select.onchange = () => display(true, 0)
byId('input').onclick = () => display(true, 0)
byId('pitch').onclick = () => display(false, 0)
byId('previous').onclick = () => display(false, Number(range.value) - 1)
byId('next').onclick = () => display(false, Number(range.value) + 1)
range.oninput = () => display(false, Number(range.value))
display(true, 0)
