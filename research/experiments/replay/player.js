// Use the same pitch scale and clock for both recorded possessions.
const data = JSON.parse(document.getElementById('data').textContent)
const el = (id) => document.getElementById(id)
const slider = el('scrub')
const names = ['ball', '8', '7', '3']
const colors = ['#ffffff', '#caff83', '#caff83', '#9dcdff']
const ms = (t) => Math.round(t * 1000) + ' ms'
let index = 0,
  slot = 1,
  pair,
  bounds,
  anim = 0,
  active = []
el('interactive').hidden = false
function stateOf(attempt) {
  if (attempt.received) return attempt.clean ? 'Clean reception' : '#7 recovers'
  if (attempt.control === 8) return '#8 regains'
  if (attempt.control === 3) return '#3 controls'
  return 'Loose ball'
}
function draw(field, attempt, tick) {
  const canvas = el('field' + field)
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  const dpi = Math.min(devicePixelRatio, 2)
  if (canvas.width !== Math.round(width * dpi) || canvas.height !== Math.round(height * dpi)) {
    canvas.width = Math.round(width * dpi)
    canvas.height = Math.round(height * dpi)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpi, 0, 0, dpi, 0, 0)
  const scale = Math.min((width - 44) / (bounds.r - bounds.l), (height - 44) / (bounds.b - bounds.t))
  const x = (v) => width / 2 + scale * (v - (bounds.r + bounds.l) / 2)
  const y = (v) => height / 2 + scale * (v - (bounds.b + bounds.t) / 2)
  ctx.fillStyle = '#144437'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#ffffff08'
  for (let k = -80; k < 80; k += 4) ctx.fillRect(x(k), 0, scale * 2, height)
  ctx.strokeStyle = '#b1ebd12e'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x(0), 0)
  ctx.lineTo(x(0), height)
  ctx.stroke()
  const end = Math.min(attempt.frames.length - 1, tick)
  const t = end / data.hz
  const touches = attempt.touches.filter((a) => a.time <= t)
  for (const off of [1, 2, 3, 0]) {
    ctx.strokeStyle = colors[off] + (off === 0 ? 'f0' : 'b0')
    ctx.lineWidth = off === 0 ? 2.35 : 1.8
    ctx.setLineDash(off === 0 ? [] : [4, 6])
    ctx.beginPath()
    let path = attempt.frames.slice(0, end + 1).map((f, i) => ({ time: i / data.hz, position: f[off] }))
    if (off === 0) path = path.concat(touches).sort((a, b) => a.time - b.time)
    for (const p of path) ctx.lineTo(x(p.position[0]), y(p.position[1]))
    ctx.stroke()
  }
  ctx.setLineDash([])
  const hit = touches.find((a) => a.player === 3)
  if (hit) {
    ctx.strokeStyle = colors[3]
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x(hit.position[0]), y(hit.position[1]), 8.5, 0, 2 * Math.PI)
    ctx.stroke()
  }
  for (const off of [1, 2, 3, 0]) {
    const [px, py] = attempt.frames[end][off],
      cx = x(px),
      cy = y(py)
    const r = off ? (width < 360 ? 10 : 12) : 5
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = colors[off]
    ctx.fill()
    ctx.strokeStyle = '#0c291f'
    ctx.lineWidth = 1.8
    ctx.stroke()
    if (off) {
      ctx.font = 'bold ' + (width < 360 ? 12 : 14) + 'px system-ui'
      ctx.fillStyle = '#0d2820'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(names[off], cx, cy)
    }
  }
  const last = touches.at(-1)
  let text = '#8 is waiting.'
  if (t >= data.cases[index].delays[slot]) text = '#8 is approaching the ball.'
  if (last) text = 'Last touch by #' + last.player + ' at ' + ms(last.time) + '.'
  if (end === attempt.frames.length - 1)
    text =
      (attempt.control ? '#' + attempt.control + ' gained control' : 'The ball was loose') +
      ' at ' +
      t.toFixed(2) +
      ' s.'
  const node = el('note' + field)
  node.firstChild.textContent = text
  node.lastChild.textContent =
    (attempt.kickTime !== null && t >= attempt.kickTime ? 'Kick at ' + ms(attempt.kickTime) : 'Before the kick') +
    ' / ' +
    (hit ? '#3 touch at ' + ms(hit.time) : 'No defender touch')
}
function paint() {
  const tick = Number(slider.value)
  pair.forEach((arm, id) => draw(id, arm, tick))
  el('clock').textContent = (tick / data.hz).toFixed(2) + ' s'
  slider.setAttribute('aria-valuetext', el('clock').textContent)
  el('play').textContent = anim ? 'Pause' : slider.value === slider.max ? 'Replay' : 'Play'
  el('back').disabled = tick === 0
  el('step').disabled = slider.value === slider.max
}
function pause() {
  if (anim) cancelAnimationFrame(anim)
  anim = 0
  paint()
}
function choose(i) {
  slot = i
  const cur = data.cases[index]
  pair = active.map((n) => cur.grid[slot][n])
  const points = pair.flatMap((p) => p.frames.flat())
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  bounds = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }
  const hits = pair.filter((p) => p.received).length
  for (const [j, b] of Array.from(el('choices').children).entries()) b.setAttribute('aria-pressed', String(i === j))
  for (let j = 0; j < 2; j++) {
    const run = cur.runs[active[j]]
    const title = run ? '#3 runs for ' + ms(run) : '#3 reacts immediately'
    el('run' + j).value = String(active[j])
    const status = el('score' + j)
    status.textContent = stateOf(pair[j])
    status.className = pair[j].received ? 'gain' : 'loss'
    const desc =
      title +
      '. ' +
      (i === 0 ? 'Immediate approach.' : 'Approach after ' + ms(cur.delays[i]) + '.') +
      ' ' +
      status.textContent +
      '.'
    el('field' + j).setAttribute('aria-label', desc)
    el('note' + j).replaceChildren(document.createTextNode(' '), document.createElement('small'))
  }
  el('readout').textContent = hits + ' of 2 reached #7'
  const finding = el('finding')
  const defaults = active.every((r, j) => r === cur.active[j])
  const shared = cur.delays.filter((_, d) => active.every((n) => cur.grid[d][n].received))
  const startLabel = (t) => (t ? ms(t) : 'an immediate start')
  if (!defaults) {
    finding.textContent = shared.length
      ? 'For this pair, the earliest option that worked twice was ' +
        startLabel(shared[0]) +
        '. Check the full table to see how that start performed against the other runs.'
      : 'No single start worked on both runs. Check all nine reactions below before drawing a conclusion about this opening.'
  } else if (!index) {
    if (i === 0)
      finding.textContent =
        'Starting now succeeds on the shorter run. Try 100 ms to reverse the outcome, then 200 ms to see both passes go through.'
    else if (i === 1)
      finding.textContent =
        'The model waited 100 ms. It rescued one pass and lost the other. Try 200 ms to see a delay that works against both defenders.'
    else if (hits === 2)
      finding.textContent =
        'Starting at 200 or 300 ms works against both reactions. The first visible difference arrives at 400 ms. Change the shorter run to 400 ms. Only an immediate start worked against that defender.'
    else
      finding.textContent =
        'The openings look identical through 300 ms. Waiting for visible evidence can close a useful option. Try 200 or 300 ms.'
  } else if (index === 1) {
    finding.textContent =
      'No single delay works against both reactions. The first clue arrives at 100 ms. By then the only successful start against the quicker reaction has passed.'
  } else {
    finding.textContent =
      'At 100 ms, only the defender who reacted immediately had changed speed. For that run, waiting 300 ms worked. A 100 ms start worked on all runs of 300 ms or longer. This is a hindsight example.'
  }
  const table = el('results')
  for (const [r, node] of Array.from(table.children).entries()) {
    node.classList.toggle('active', active.includes(r - 1))
    for (const [c, cell] of Array.from(node.children).entries()) cell.classList.toggle('chosenTime', c === slot + 1)
  }
  slider.max = Math.max(...pair.map((p) => p.frames.length)) - 1
  slider.value = slider.max
  pause()
}
// Controls change which measured trial is displayed, never the simulation.
function choices() {
  const cur = data.cases[index]
  el('choices').replaceChildren()
  cur.delays.forEach((t, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = t === 0 ? 'Now' : String(Math.round(1000 * t))
    const score = document.createElement('small')
    const hits = active.filter((j) => cur.grid[i][j].received).length
    score.className = hits === 2 ? 'gain' : hits === 0 ? 'loss' : ''
    score.textContent = hits + ' / 2'
    button.append(score)
    button.setAttribute('aria-label', (t ? ms(t) : 'Now') + ', ' + hits + ' of 2 passes received')
    button.onclick = () => choose(i)
    el('choices').append(button)
  })
  choose(slot)
}
function load(n) {
  index = n
  const cur = data.cases[index]
  active = [...cur.active]
  slot = index === 2 ? 2 : 1
  el('question').textContent = [
    'Can one delay work for both?',
    'Is there time for a clue?',
    'When can another look help?'
  ][index]
  el('seed').textContent = 'Play ' + (n + 1) + ' of ' + data.cases.length + ' / Development seed ' + cur.seed
  el('previous').disabled = n === 0
  el('next').disabled = n === data.cases.length - 1
  for (const j of [0, 1]) {
    const input = el('run' + j)
    input.replaceChildren(...cur.runs.map((r, i) => new Option(ms(r), String(i))))
    input.onchange = () => {
      const next = Number(input.value)
      if (active[1 - j] === next) active[1 - j] = active[j]
      active[j] = next
      choices()
    }
  }
  const table = el('results')
  table.replaceChildren()
  for (let r = -1; r < cur.runs.length; r++) {
    const row = document.createElement('div')
    row.setAttribute('role', 'row')
    for (let d = -1; d < cur.delays.length; d++) {
      const cell = document.createElement('div')
      cell.setAttribute('role', r < 0 ? 'columnheader' : d < 0 ? 'rowheader' : 'cell')
      if (d < 0) cell.textContent = r < 0 ? 'Run' : ms(cur.runs[r])
      else if (r < 0) cell.textContent = d === 0 ? 'Now' : Math.round(cur.delays[d] * 1000)
      else {
        const trial = cur.grid[d][r]
        const label = trial.clean ? 'Clean' : trial.received ? 'Rebound' : 'Miss'
        cell.className = trial.clean ? 'clean' : trial.received ? 'via' : 'fail'
        cell.textContent = label
        cell.setAttribute('aria-label', ms(cur.runs[r]) + ' run, ' + ms(cur.delays[d]) + ' delay, ' + label)
      }
      row.append(cell)
    }
    table.append(row)
  }
  choices()
}
el('play').onclick = () => {
  if (anim) return pause()
  if (slider.value === slider.max) slider.value = 0
  const cursor = Number(slider.value),
    start = performance.now()
  let lastTick = cursor
  function step(now) {
    slider.value = cursor + Math.floor(((now - start) * data.hz) / 2000)
    if (slider.value === slider.max) return pause()
    if (Number(slider.value) !== lastTick) {
      paint()
      lastTick = Number(slider.value)
    }
    anim = requestAnimationFrame(step)
  }
  anim = requestAnimationFrame(step)
  paint()
}
el('back').onclick = () => {
  slider.stepDown()
  pause()
}
el('step').onclick = () => {
  slider.stepUp()
  pause()
}
el('previous').onclick = () => load(index - 1)
el('next').onclick = () => load(index + 1)
slider.oninput = pause
window.addEventListener('resize', paint)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
load(0)
