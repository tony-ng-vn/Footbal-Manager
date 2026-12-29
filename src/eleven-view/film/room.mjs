import markup from './room.html?raw'
import styles from './room.css?inline'
import { cameraTrack } from '../camera.ts'
import { showInspector } from '../inspector.ts'
import { recording, canInspect, pictureKey, find, dist, fmt, HZ, playerName as name } from './archive.mjs'
import {
  scenes,
  sighting,
  pressure,
  offline,
  routeEvidence,
  drawing,
  lossEvidence,
  asksAboutRun,
  runEvidence,
  lineOfSight,
} from './staff.mjs'
import { validateAction } from './actions.mjs'
import { run } from './motion.mjs'
import { comparison } from './trial-controls.mjs'
import { findScenes, similar, outcome } from './scenes.mjs'
import { Plane, Vector2, Vector3, Raycaster } from 'three'

// The dialog borrows the existing canvas and presentation. Nothing in the
// review writes back to the match clock, the worker, or the match inspector.
export async function openFilm({
  dialog,
  canvas,
  live,
  archive,
  config,
  at: entry,
  end,
  view,
  speed,
  player,
  goal,
  signal,
}) {
  const data = recording(config, archive, end)
  const host = document.createElement('div')
  const scope = host.attachShadow({ mode: 'open' })
  const sheet = document.createElement('style')
  sheet.textContent = styles
  scope.innerHTML = markup
  scope.append(sheet)
  const $ = (id) => scope.getElementById(id)
  const parent = canvas.parentNode,
    click = canvas.onclick
  const listeners = new AbortController()
  const closed = Promise.withResolvers()
  let disposed = false
  const observer = new ResizeObserver(refresh)
  const leave = () => closed.resolve()
  const set = (id, s) => {
    if ($(id).textContent !== s) $(id).textContent = s
  }
  const seek = $('seek'),
    drawings = $('drawings'),
    undoButton = scope.querySelector('[data-act="undo"]')
  const fill = (el, items) => el.replaceChildren(...items.map(([k, v]) => new Option(v, k)))
  const button = (parent, id, title, fn) => {
    const b = document.createElement('button')
    b.id = id
    b.textContent = title
    b.type = 'button'
    b.onclick = fn
    $(parent).append(b)
    return b
  }
  let trialView, priorView
  let drawn,
    at = entry,
    paused = true,
    last = 0,
    dirty = true,
    scheduled = false
  let selected,
    target,
    mode = '',
    scene,
    menu,
    mark,
    stopAt,
    questionAt,
    earlier,
    version = 0,
    pending,
    ghost
  const undo = []
  const bound = (t) => Math.max(0, Math.min(data.end, t))
  const snapshot = () => ({
    key: data.key,
    at,
    paused,
    selected,
    target,
    view: $('camera').value,
    speed: $('speed').value,
  })
  const current = () => ({
    clip: data.key + ':' + (scene?.id ?? 'match'),
    revision: version,
    selected,
    target,
    roster: [...data.ids],
    tick: Math.floor(at),
    end: data.end,
  })
  function override(holdStop = false) {
    version++
    pending?.abort()
    pending = null
    $('ask').disabled = false
    $('cancel').hidden = true
    set('mode', $('codex').checked ? 'Ask Codex' : 'Offline demo')
    if (holdStop !== true) stopAt = undefined
  }
  function schedule() {
    if (!scheduled && !disposed) {
      scheduled = true
      requestAnimationFrame(animate)
    }
  }
  function refresh() {
    dirty = true
    schedule()
  }
  function pause(value = true) {
    paused = value
    last = 0
    $('play').setAttribute('aria-label', paused ? 'Play' : 'Pause')
    $('playIcon').setAttribute('d', paused ? 'M5 3L17 10L5 17Z' : 'M4 3h4v14H4zM12 3h4v14h-4z')
    $('match').dataset.playback = paused ? 'paused' : 'playing'
    refresh()
  }
  function go(t) {
    at = bound(t)
    refresh()
  }
  function animate(now) {
    scheduled = false
    if (disposed) return
    if (!paused) {
      if (last) at = bound(at + (Math.min(125, now - last) * HZ * Number($('speed').value)) / 1000)
      if (at >= (stopAt ?? data.end)) {
        at = stopAt ?? data.end
        stopAt = undefined
        pause()
        finishWatch()
      }
      last = now
      dirty = true
    }
    if (dirty)
      try {
        draw()
      } catch (err) {
        closed.reject(err)
        return
      }
    if (!paused) schedule()
  }
  function label(source, title, detail) {
    set('source', source)
    set('title', title)
    set('detail', detail)
    if (dragging) return
    const panel = $('scroll'),
      box = $('answer')
    const area = panel.getBoundingClientRect(),
      reply = box.getBoundingClientRect()
    if (reply.top < area.top || reply.height > area.height) panel.scrollTop += reply.top - area.top - 6
    else if (reply.bottom > area.bottom) panel.scrollTop += reply.bottom - area.bottom + 6
  }
  function resetMarks() {
    compare = null
    dragging = null
    if ($('reveal')) $('reveal').hidden = true
    mark = undefined
    mode = ''
    ghost = null
    undo.length = 0
    undoButton.disabled = true
    earlier = null
    questionAt = null
    $('comeBack').hidden = $('runThrough').hidden = $('passerSight').hidden = true
    set('runThrough', 'Play through')
    $('inspect').open = false
    $('cue').hidden = true
    drawings.replaceChildren()
    $('overlay').replaceChildren()
  }
  function select(id, other) {
    const before = selected
    selected = id
    target = other ?? (target === selected ? before : target)
    if (!data.ids.includes(target) || target === id)
      target = data.ids.find((s) => s !== id && s.split('-')[0] === id.split('-')[0])
    $('player').value = selected
    fill(
      $('target'),
      data.ids.filter((s) => s !== selected).map((s) => [s, name(s)]),
    )
    $('target').value = target
    $('traceRun').hidden = target.split('-')[0] !== id.split('-')[0]
  }
  function setScene(s) {
    override()
    pause()
    resetMarks()
    scene = s
    $('scene').value = s.id
    select(s.player, s.target)
    go(s.focus)
    mode = 'pair'
    label(
      'Recording / ' + fmt(at),
      name(selected) + ' and ' + name(target),
      s.id === 'turn'
        ? 'Watch the runner and the ball. Ask why he changed his run, or choose Trace the run.'
        : 'Watch the two shirts or check what the selected player could see.',
    )
  }
  function pointAt(id) {
    override()
    pause()
    resetMarks()
    select(id)
    mode = 'pair'
    label(
      'Recording / ' + fmt(at),
      'Watch ' + name(selected),
      'Choose a passage or click another player on the pitch.',
    )
  }
  function manual(t) {
    override()
    pause()
    resetMarks()
    go(t)
    mode = 'pair'
    label('Recording / ' + fmt(at), name(selected), 'Ask about this moment.')
  }
  function toggle() {
    override(true)
    if (at >= data.end && paused) go(0)
    if (paused && ghost) resetMarks()
    pause(!paused)
  }
  // The broadcast remains native. Guided framing is built from the current pose
  // and uses the existing camera without the broadcast's look ahead.
  function guide(camera, pose, w, h) {
    if (trialView?.active) {
      const frame = { tick: 0, ball: find(pose, run.player), players: [] }
      const c = cameraTrack([frame], config.pitch, w / h, 'Touchline', 1, new Set(), h)(0)
      c.zoom = 2.35
      c.updateProjectionMatrix()
      return c
    }
    if (!mode || mode === 'watch') return camera
    const a = find(pose, selected)
    const b = find(pose, mark?.other ?? target)
    const pair = !['follow', 'ghost'].includes(mode) && b
    const centre = pair ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a
    const gap = pair ? dist(a, b) : 0
    const angle = mode === 'follow' ? 'Touchline' : gap > 28 ? 'Wide' : 'Broadcast'
    const frame = { tick: 0, ball: centre, players: [] }
    const c = cameraTrack([frame], config.pitch, w / h, angle, 1, new Set(), h)(0)
    if (angle === 'Broadcast') {
      c.zoom = Math.min(1.55, Math.max(0.76, 24 / (gap + 10)))
      c.updateProjectionMatrix()
    }
    return c
  }
  const cyan = '#94e8ff',
    cream = '#e1ff8b',
    orange = '#ffd48a'
  function svg(node, props, text) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', node)
    for (const [k, v] of Object.entries(props)) el.setAttribute(k, v)
    if (text) el.textContent = text
    drawings.append(el)
    return el
  }
  function route(from, to, color) {
    const a = live.project(from, 0.06),
      b = live.project(to, 0.06)
    svg('line', {
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      stroke: color,
      'stroke-dasharray': '7 5',
      'stroke-width': 2.4,
    })
  }
  let placed = []
  function tag(p, color, title) {
    const { x, y, depth } = live.project(p, 0.04)
    if (Math.abs(depth) > 1) return
    const h = live.project(p, 2.08)
    svg('ellipse', { cx: x, cy: y, rx: 13, ry: 6, fill: 'none', stroke: color, 'stroke-width': 2.5 })
    // Keep the second badge off the first player's head when they overlap.
    const conflict = placed.find((q) => Math.abs(h.x - q.x) < 31 && h.y >= q.y - 22 && h.y <= q.base + 14)
    const sign = conflict && h.x < conflict.x ? -1 : 1
    let left = h.x
    if (conflict) left = conflict.x + sign * 36
    left = Math.min(canvas.clientWidth - 16, Math.max(16, left))
    placed.push({ x: left, y: h.y, base: y })
    if (left !== h.x)
      svg('line', { x1: left, y1: h.y - 4, x2: h.x, y2: h.y + 4, stroke: color, 'stroke-width': 1.5 })
    svg('rect', { x: left - 14, y: h.y - 20, width: 28, height: 19, rx: 6, fill: color })
    svg(
      'text',
      { x: left, y: h.y - 6, 'text-anchor': 'middle', fill: '#0a171b', 'font-size': 12, 'font-weight': 760 },
      title,
    )
  }
  function overlay(pose) {
    drawings.replaceChildren()
    const size = '0 0 ' + canvas.clientWidth + ' ' + canvas.clientHeight
    drawings.setAttribute('viewBox', size)
    $('overlay').setAttribute('viewBox', size)
    if (trialView?.active || !mode || mode === 'watch') return
    const a = find(pose, selected),
      b = find(pose, mark?.other ?? target)
    placed = []
    if (mode === 'run' && mark?.path) {
      // Extend only over the part already played. Never project the request
      // target as if it were where the player's body actually went.
      const path = mark.path.slice(0, Math.floor(at) - mark.jump + 1)
      path.push(a)
      const points = path.map((p) => {
        const { x, y } = live.project(p, 0.05)
        return x + ',' + y
      })
      svg('polyline', {
        points: points.join(' '),
        fill: 'none',
        stroke: cream,
        'stroke-width': 3,
        'stroke-linejoin': 'round',
      })
    }
    if (mode === 'lane' && mark?.blocker) route(a, b, cream)
    if (mode === 'pressure') route(a, b, orange)
    tag(a, cream, String(a.number))
    if (!['follow', 'ghost'].includes(mode) && b) tag(b, b.team === a.team ? cyan : orange, String(b.number))
    if (mode === 'lane' && mark?.blocker) {
      const opp = find(pose, mark.blocker)
      tag(opp, orange, String(opp.number))
    }
    if (ghost) drawGhost()
  }
  function draw() {
    dirty = false
    const crossing = at === entry && scene === currentMoment ? goal : undefined
    drawn = live.draw(at, $('camera').value, crossing, undefined, { guide, originalStep: trialView?.original })
    const t = Math.floor(at)
    $('match').dataset.tick = t
    set('score', drawn.picture.score.join('  '))
    set('clock', fmt(t).slice(0, 5))
    set('time', fmt(t) + ' / ' + fmt(data.end))
    $('time').dataset.now = fmt(t)
    seek.value = String(t)
    seek.style.setProperty('--pos', (t / data.end) * 100 + '%')
    seek.setAttribute('aria-valuetext', fmt(t))
    overlay(drawn.pose)
    if (!trialView?.active && $('inspect').open) {
      if (!canInspect(data, crossing ? t - 1 : t)) {
        $('overlay').replaceChildren()
        $('coach').replaceChildren()
        $('readout').replaceChildren()
        set('role', 'This sample has an incomplete player record.')
        return
      }
      showInspector({
        config,
        archive,
        drawn,
        live,
        go: manual,
        scope,
        goal: crossing,
        showMarks: paused && !ghost && at === t,
      })
    } else $('overlay').replaceChildren()
  }
  function answer(q, type) {
    resetMarks()
    pause()
    mark = q
    mode = type
    const origin = at
    if (q.jump !== null && q.jump !== undefined && q.jump < origin) {
      if (Number.isInteger(q.jump) && q.jump >= 0) {
        questionAt = origin
        go(q.jump)
        $('comeBack').hidden = $('runThrough').hidden = false
        set('comeBack', 'Return to ' + fmt(origin))
      }
    } else if (Number.isInteger(q.earlier)) {
      earlier = q.earlier
      $('comeBack').hidden = false
      set('comeBack', 'Earlier sighting / ' + fmt(earlier))
    }
    if (q.view) {
      $('passerSight').hidden = false
      set('passerSight', 'Check ' + name(q.view.from) + ' at ' + fmt(q.view.tick))
    }
    label(q.source, q.headline, q.text)
  }
  function moveToPoint(t) {
    override()
    pause()
    go(t)
    $('comeBack').hidden = $('runThrough').hidden = true
    questionAt = null
  }
  function action(request, issued = current(), question = '') {
    const q = validateAction(request, issued, current())
    if (!q) {
      if (issued.revision === version)
        label('No change', 'Try one request', 'Choose one shirt and use a control below the player names.')
      return
    }
    const { player, action: verb, amount } = q
    if (verb === 'play' || verb === 'pause') {
      if (paused === (verb === 'play')) toggle()
      return
    }
    override(['slower', 'faster'].includes(verb))
    if (['back', 'forward'].includes(verb)) return manual(at + (verb === 'back' ? -1 : 1) * amount * HZ)
    if (['slower', 'faster'].includes(verb)) {
      const speed = $('speed')
      speed.selectedIndex = Math.max(
        0,
        Math.min(speed.length - 1, speed.selectedIndex + (verb === 'slower' ? -1 : 1)),
      )
      return
    }
    if (selected !== player) {
      resetMarks()
      select(player)
    }
    const t = Math.floor(at)
    if (['explain', 'lane'].includes(verb)) {
      const evidence = lossEvidence(data, t, selected, question, scene.start)
      if (evidence) return answer(evidence, 'pair')
    }
    if (verb === 'sight') {
      const line = request.player === 'selected' ? lineOfSight(data, t, selected, mark?.view, question) : null
      if (!line) return answer(sighting(data, t, selected, target), 'sight')
      if (line.passer) {
        go(line.at)
        select(line.observer, line.other)
      }
      return answer(line.answer, 'sight')
    }
    if (verb === 'explain' && asksAboutRun(question)) return answer(runEvidence(data, t, selected, target), 'run')
    if (verb === 'explain') return answer(pressure(data, t, selected, target), 'pressure')
    if (verb === 'follow') {
      resetMarks()
      mode = 'follow'
      label(
        'Follow / ' + fmt(t),
        name(selected),
        'The camera follows the recorded player. Choose a camera to take back control.',
      )
      pause(false)
      return
    }
    if (verb === 'clear') {
      resetMarks()
      label('Recording', 'Marks cleared', 'The recording is unchanged.')
      refresh()
      return
    }
    return extras(verb, amount)
  }
  function request(verb, player = 'selected', amount = 0) {
    action({ action: verb, amount, player })
  }

  async function ask(event) {
    event.preventDefault()
    const question = $('question').value.trim()
    if (!question) return
    $('question').select()
    override(true)
    pause()
    const issued = current()
    if (!$('codex').checked) return action(offline(question), issued, question)
    const controller = new AbortController()
    pending = controller
    set('mode', 'Asking Codex...')
    $('ask').disabled = true
    $('cancel').hidden = false
    try {
      const response = await fetch('/__staff/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Film-Staff': 'opted-in' },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      })
      const payload = await response.json()
      if (controller.signal.aborted || issued.revision !== version || !$('codex').checked) return
      if (!response.ok) {
        label('No change', 'Codex unavailable', payload.error ?? 'Use the offline controls.')
        return
      }
      pending = null
      action(payload, issued, question)
    } catch {
      if (!controller.signal.aborted && version === issued.revision)
        label('No change', 'Connection interrupted', 'Try again or use the controls.')
    } finally {
      if (!pending || pending === controller) {
        pending = null
        $('ask').disabled = false
        $('cancel').hidden = true
        set('mode', $('codex').checked ? 'Ask Codex' : 'Offline demo')
      }
    }
  }
  function controls() {
    $('traceRun').onclick = () =>
      action({ action: 'explain', player: 'selected', amount: 0 }, current(), 'Trace the run')
    $('return').onclick = leave
    $('play').onclick = toggle
    $('seek').oninput = () => manual(Number(seek.value))
    $('speed').onchange = () => {
      override(true)
      last = 0
    }
    $('camera').onchange = () => {
      override()
      resetMarks()
      label('Recording / ' + fmt(at), name(selected), 'Your camera is now following the match.')
      refresh()
    }
    $('fullscreen').onclick = () => {
      override()
      if (document.fullscreenElement) document.exitFullscreen()
      else parent.requestFullscreen?.()
    }
    $('scene').onchange = () => {
      const s = menu.find((x) => x.id === $('scene').value)
      if (s === currentMoment) {
        $('camera').value = view
        $('speed').value = speed
      }
      if (s) setScene(s)
    }
    $('player').onchange = () => {
      const id = $('player').value
      manual(at)
      select(id)
      label('Recording / ' + fmt(at), name(id), 'Check this player at the same moment.')
    }
    $('target').onchange = () => {
      manual(at)
      select(selected, $('target').value)
    }
    $('inspect').ontoggle = () => {
      if ($('inspect').open) {
        override()
        pause()
      }
      refresh()
    }
    button('questions', 'swap', 'Swap players', () => {
      manual(at)
      select(target, selected)
      label('Recording / ' + fmt(at), name(selected), 'Check the other side of this play.')
    })
    $('passerSight').onclick = () => {
      if (mark?.view)
        action({ action: 'sight', player: 'selected', amount: 0 }, current(), 'Could the passer see the run?')
    }
    $('comeBack').onclick = () => {
      if (earlier !== null) {
        questionAt = at
        mark.jump = earlier
        override()
        pause()
        go(earlier)
        earlier = null
        $('runThrough').hidden = false
        set('comeBack', 'Return to ' + fmt(questionAt))
      } else if (questionAt !== null) moveToPoint(questionAt)
    }
    $('runThrough').onclick = () => {
      if (questionAt === null) return
      override()
      if (at >= questionAt && Number.isInteger(mark?.jump)) go(mark.jump)
      stopAt = questionAt
      pause(false)
    }
    $('staff').onsubmit = ask
    $('cancel').onclick = override
    $('codex').checked = false
    $('codex').onchange = () => {
      override()
      set(
        'privacy',
        $('codex').checked
          ? 'Sends only this question to Codex. The recording stays here.'
          : 'The offline controls use recorded evidence.',
      )
    }
    $('question').oninput = () => {
      if (pending) override()
      if (!paused) pause()
    }
    scope.querySelectorAll('[data-act]').forEach((el) => (el.onclick = () => request(el.dataset.act)))
    canvas.onclick = (e) => {
      if (!drawn || trialView?.active) return
      const area = canvas.getBoundingClientRect()
      const order = drawn.pose.players
        .map((p) => ({
          id: p.id,
          d: dist(live.project(p, 0.92), { x: e.clientX - area.x, y: e.clientY - area.y }),
        }))
        .sort((a, b) => a.d - b.d)
      if (order[0].d < 26) pointAt(order[0].id)
      else toggle()
    }
    scope.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
      }
      if (trialView?.active) {
        if (e.key === 'Escape') trialView.exit()
        return
      }
      if (e.key === 'Escape' && pending) {
        override()
        return
      }
      if (e.key === 'Escape') {
        leave()
        return
      }
      if (e.target.matches('input,textarea,select,button,summary') || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') toggle()
      else if (e.code === 'KeyR') leave()
      else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft')
        manual(at + (e.code === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 1 : 3 * HZ))
      else return
      e.preventDefault()
    })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden || paused) return
        if (trialView?.active) trialView.interrupt()
        else {
          override(true)
          pause()
        }
      },
      { signal: listeners.signal },
    )
    observer.observe(canvas)
  }
  let dragging, compare, choices
  const teamKey = 'football-film-room:team-talk:' + data.key
  const start = Math.max(0, Math.floor(entry) - 4 * HZ)
  const currentMoment = {
    id: 'current',
    title: 'Current moment',
    focus: entry,
    start,
    end: Math.min(end, Math.ceil(entry) + 3 * HZ),
  }
  function installExtras() {
    $('editing').hidden = false
    undoButton.disabled = true
    if (data.seed === 83167 && data.end >= run.end)
      trialView = comparison({
        $,
        open() {
          priorView = { ...snapshot(), stopAt }
          override()
          pause()
          $('speed').value = '1'
          $('camera').value = 'Touchline'
        },
        seek(t, end) {
          pause()
          go(t)
          stopAt = end ?? undefined
          if (end) pause(false)
        },
        stop() {
          stopAt = undefined
          pause()
        },
        close() {
          const v = priorView
          priorView = null
          $('speed').value = v.speed
          $('camera').value = v.view
          stopAt = v.stopAt
          go(v.at)
          pause(v.paused)
        },
      })
    button('second', 'another', 'Find another', () => request('another'))
    button('second', 'reveal', 'Reveal', reveal).hidden = true
    button('talk', 'save', 'Save team talk', () => request('save'))
    button('talk', 'reopen', 'Reopen', reopen)
    $('reopen').disabled = !readSaved()
    function ground(event) {
      const rect = canvas.getBoundingClientRect()
      const uv = new Vector2(
        (2 * (event.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (event.clientY - rect.top)) / rect.height,
      )
      const line = new Raycaster()
      line.setFromCamera(uv, live.camera())
      return line.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3())
    }
    drawings.addEventListener('pointerdown', (event) => {
      if (!ghost || dragging || !event.target.closest('[data-ghost]')) return
      const point = ground(event)
      if (!point) return
      override()
      event.preventDefault()
      dragging = { id: event.pointerId, start: ghost.to, dx: ghost.to.x - point.x, dy: ghost.to.y - point.z }
      drawings.setPointerCapture(event.pointerId)
    })
    drawings.addEventListener('pointermove', (event) => {
      if (!dragging || event.pointerId !== dragging.id) return
      const p = ground(event)
      if (!p) return
      showGhost({ x: p.x + dragging.dx, y: p.z + dragging.dy })
    })
    function end(event) {
      if (!dragging || event.pointerId !== dragging.id) return
      if (event.type === 'pointercancel') showGhost(dragging.start)
      else if (ghost && dist(ghost.to, dragging.start) > 0.001) undo.push(dragging.start)
      dragging = null
    }
    drawings.addEventListener('pointercancel', end)
    drawings.addEventListener('pointerup', end)
    drawings.addEventListener('lostpointercapture', end)
  }
  function showGhost(point) {
    const g = drawing(data.archive.frame(Math.floor(at)), selected, point)
    if (!g) return
    ghost = g
    undoButton.disabled = undo.length === 0
    mode = 'ghost'
    label('Drawing only / ' + fmt(Math.floor(at)), g.headline, g.text)
    refresh()
  }
  function drawGhost() {
    const p = live.project(ghost.to, 0.05)
    route(ghost.from, ghost.to, cream)
    const group = svg('g', {
      'data-ghost': 'true',
      transform: 'translate(' + p.x + ' ' + p.y + ')',
      fill: '#172925c9',
      stroke: cream,
      'stroke-width': 2,
    })
    const field = (tag, attrs, text) => group.append(svg(tag, attrs, text))
    field('circle', { cx: 0, cy: -5, r: 26, fill: 'transparent', stroke: 'none' })
    field('ellipse', { cx: 0, cy: 0, rx: 16, ry: 7, fill: 'none', 'stroke-dasharray': '4 3' })
    field('path', {
      d: 'M-7 -34 L-19 -29 L-15 -20 L-10 -22 V-5 H10 V-22 L15 -20 L19 -29 L7 -34 Q0 -27 -7 -34Z',
      'stroke-dasharray': '4 2',
    })
    field(
      'text',
      { x: 0, y: -13, fill: cream, stroke: 'none', 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 750 },
      String(find(drawn.pose, selected).number),
    )
  }
  function save() {
    try {
      const record = {
        version: 1,
        key: data.key,
        seed: data.seed,
        picture: pictureKey(data, at),
        at,
        selected,
        target: mode === 'sight' && mark?.other ? mark.other : target,
        scene: scene.id,
        mode,
        point: ghost?.to ?? null,
        questionAt,
        view: $('camera').value,
        speed: $('speed').value,
      }
      localStorage.setItem(teamKey, JSON.stringify(record))
      $('reopen').disabled = false
      set('cue', 'Team talk saved in this browser / ' + fmt(at))
      $('cue').hidden = false
    } catch {
      label('Storage unavailable', 'This browser could not save', 'The drawing is still here.')
    }
  }
  function readSaved() {
    try {
      const v = JSON.parse(localStorage.getItem(teamKey))
      if (
        v?.version !== 1 ||
        v.key !== data.key ||
        v.seed !== data.seed ||
        !data.ids.includes(v.selected) ||
        !data.ids.includes(v.target) ||
        v.selected === v.target ||
        !Number.isFinite(v.at) ||
        bound(v.at) !== v.at ||
        v.picture !== pictureKey(data, v.at)
      )
        return null
      if (
        !Array.from($('camera').options).some((o) => o.value === v.view) ||
        !Array.from($('speed').options).some((o) => o.value === v.speed)
      )
        return null
      return v
    } catch {
      return null
    }
  }
  function reopen() {
    const v = readSaved()
    if (!v) return label('This recording', 'No matching team talk', 'Save a moment from this recording first.')
    override()
    resetMarks()
    pause()
    scene = menu.find((s) => s.id === v.scene) ?? menu[0]
    $('scene').value = scene.id
    go(v.at)
    select(v.selected, v.target)
    $('camera').value = v.view
    $('speed').value = v.speed
    if (v.mode === 'ghost' && Number.isFinite(v.point?.x) && Number.isFinite(v.point?.y)) {
      undo.push(null)
      showGhost(v.point)
    } else if (['sight', 'pressure', 'lane', 'run'].includes(v.mode)) {
      const origin =
        Number.isFinite(v.questionAt) && v.questionAt >= v.at && v.questionAt <= data.end ? v.questionAt : v.at
      const what = { sight: 'sight', pressure: 'explain', lane: 'lane' }[v.mode]
      go(origin)
      if (v.mode === 'run') $('traceRun').click()
      else request(what)
      go(v.at)
    } else {
      mode = ['follow', 'pair'].includes(v.mode) ? v.mode : ''
      label('Team talk / ' + fmt(v.at), name(selected), 'Restored the local recording and your selection.')
    }
  }
  function extras(verb, amount) {
    if (verb === 'lane') {
      const fallback = selected === scene.player && at >= scene.start && at <= scene.end ? scene.passer : null
      return answer(routeEvidence(data, at, selected, target, fallback), 'lane')
    }
    if (verb === 'wider') {
      const last = ghost?.to ?? null
      if (!last) {
        resetMarks()
        pause()
        go(Math.floor(at))
      }
      undo.push(last)
      showGhost(last ? { x: last.x, y: last.y + (last.y < 0 ? -amount : amount) } : amount)
    }
    if (verb === 'undo') {
      if (!undo.length) return
      const point = undo.pop()
      if (point) return showGhost(point)
      resetMarks()
      mode = 'pair'
      label('Recorded play', 'Drawing removed', 'The original player stayed in place.')
      refresh()
    }
    if (verb === 'save') {
      pause()
      save()
    }
    if (verb === 'original') {
      resetMarks()
      go(scene.start)
      stopAt = scene.end
      pause(false)
      label('Original recording', 'Watch it again', 'The original match is playing without annotations.')
    }
    if (verb === 'another') another()
  }
  function another() {
    // Choose only on the decision frame. Consequences remain hidden until a reveal.
    const from =
      choices.filter((s) => s.focus <= Math.floor(at) && s.end >= Math.floor(at)).at(-1) ??
      choices.find((s) => s.start <= Math.floor(at) && s.end >= Math.floor(at)) ??
      (at >= scene.start && at <= scene.end && scene.passer
        ? choices.find((s) => s.player === scene.passer && s.focus >= scene.start && s.focus <= scene.end)
        : null)
    const next = from && similar(choices, from)
    if (!next) {
      label(
        'Scene search',
        'No close comparison',
        'I could not verify a similar control with a short option and a different sequence of touches in this recording.',
      )
      return
    }
    resetMarks()
    pause()
    compare = { from, next, complete: false }
    mode = 'watch'
    $('speed').value = '1'
    $('camera').value = 'Broadcast'
    $('reveal').hidden = false
    $('reveal').disabled = true
    label(
      'Second passage',
      'What would you do here?',
      'Watch the next few seconds. Decide what changed before revealing the evidence.',
    )
    go(next.start)
    stopAt = next.end
    pause(false)
  }
  function finishWatch() {
    if (trialView?.active) return trialView.finish(at)
    if (questionAt !== null && at === questionAt) {
      set('runThrough', 'Watch again')
      $('comeBack').hidden = true
    }
    if (compare && at === compare.next.end) {
      compare.complete = true
      $('reveal').disabled = false
      label(
        'Second passage',
        'Did you spot the difference?',
        'Reveal the evidence when you have a view of your own.',
      )
    }
  }
  function reveal() {
    if (!compare?.complete) return
    const { from, next } = compare
    const summary = (s) => {
      const e = s.evidence.prefix
      const contacts = s.evidence.after.slice(0, 2)
      const after = contacts.length
        ? 'Next came ' + contacts.map((q) => name(q.player) + ' at ' + q.time.toFixed(2) + ' s').join(', then ')
        : 'No further contact was recorded here'
      return (
        fmt(s.focus) +
        ' / ' +
        name(s.player) +
        ' controlled with a defender ' +
        e.pressure.toFixed(1) +
        ' m away. ' +
        name(s.target) +
        ' was ' +
        e.range.toFixed(1) +
        ' m away. ' +
        after +
        '.'
      )
    }
    override()
    resetMarks()
    select(next.player, next.target)
    mode = 'pair'
    go(next.focus)
    pause()
    scene = next
    if (!$('scene').querySelector('option[value="' + next.id + '"]')) {
      menu.push(next)
      $('scene').append(new Option(fmt(next.focus) + ' / ' + name(next.player) + ' under pressure', next.id))
    }
    $('scene').value = next.id
    const verdict = {
      opponent: 'An opponent got a touch',
      teammate: 'A teammate got a touch',
      'same player': 'Only the same player touched it again',
    }
    label(
      'Two controls under pressure',
      verdict[outcome(next)],
      summary(next) +
        '\n\n' +
        summary(from) +
        '\n\nThese are contacts in the next 1.5 seconds. They cannot establish control.',
    )
  }

  function setup() {
    const main = data.seed === 83167
    const f = archive.frame(Math.floor(entry))
    const inPassage = main && scenes.some((s) => entry >= s.start && entry <= s.end)
    const focus =
      player ?? (inPassage ? 'home-8' : f.players.toSorted((a, b) => dist(a, f.ball) - dist(b, f.ball))[0].id)
    const subject = find(f, focus)
    const opponent = f.players
      .filter((o) => o.team !== subject.team)
      .sort((a, b) => dist(a, subject) - dist(b, subject))[0]
    currentMoment.player = focus
    currentMoment.target = opponent.id
    choices = findScenes(data)
    const bookmarks = main ? scenes.filter((s) => s.end <= end) : []
    const nearby = choices
      .filter((s) => !bookmarks.some((b) => s.focus >= b.start && s.focus <= b.end))
      .sort((a, b) => Math.abs(a.focus - entry) - Math.abs(b.focus - entry))
      .slice(0, 3)
    menu = [currentMoment, ...bookmarks, ...nearby]
    scene = currentMoment
    const alt = $('changeClip')
    alt.href = main ? '?seed=20261220&passage=144' : '?seed=83167&passage=250'
    alt.textContent = (main ? 'Watch an unfamiliar passage' : 'Watch the first passage') + ' in a new tab'
    alt.onclick = () => override()
    fill(
      $('scene'),
      menu.map((s) => [s.id, fmt(s.focus) + ' / ' + s.title]),
    )
    fill(
      $('player'),
      data.ids.map((s) => [s, name(s)]),
    )
    $('speed').value = speed
    $('camera').value = view
    seek.max = end
    select(focus, opponent.id)
    controls()
    installExtras()
    label('Recording / ' + fmt(entry), 'Watch ' + name(focus), 'Choose a passage or click a player on the pitch.')
    pause()
    draw()
    $('question').focus({ preventScroll: true })
  }

  async function checkConnection() {
    if (!import.meta.env.DEV || location.hostname !== '127.0.0.1') return
    try {
      const res = await fetch('/__staff/status', { signal: listeners.signal })
      if (!res.ok || !(await res.json()).available || disposed) return
      $('codex').disabled = false
      set('privacy', 'Choose Ask Codex to send only your question.')
    } catch {
      /* Normal Matchday also works without a staff server. */
    }
  }

  try {
    dialog.replaceChildren(host)
    $('surface').replaceWith(canvas)
    dialog.addEventListener(
      'cancel',
      (event) => {
        event.preventDefault()
        leave()
      },
      { signal: listeners.signal },
    )
    signal.addEventListener('abort', leave, { once: true })
    dialog.showModal()
    setup()
    void checkConnection()
    await closed.promise
  } finally {
    disposed = true
    version++
    pending?.abort()
    observer.disconnect()
    listeners.abort()
    signal.removeEventListener('abort', leave)
    canvas.onclick = click
    parent.prepend(canvas)
    dialog.close()
    host.remove()
  }
}
