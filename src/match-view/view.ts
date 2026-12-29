import './style.css'
import { finish, recordView, watch, watchForView } from '../small-match/index.ts'
import { TICK_HZ, type Player } from '../types.ts'
import type { MatchEvent, Point } from '../small-match/model.ts'
import type { Angle } from './camera.ts'
import { RADIUS as displayRadius } from '../physics/types.ts'
import type { scene } from './scene.ts'
import { timeline, type Clip } from './timeline.ts'

// The development getState() hook also exposes the full private observations.
const recordMatch = import.meta.env.DEV ? watch : watchForView
type Match = ReturnType<typeof recordMatch>
type MatchFrame = Match['frames'][number]
type Scene = Awaited<ReturnType<typeof scene>>
export type Viewport = { width: number, height: number, portrait: boolean, pixelRatio: number }

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const select = (id: string) => byId<HTMLSelectElement>(id)
const button = (id: string) => byId<HTMLButtonElement>(id)
const text = (id: string, s: string) => {
  const node = byId(id)
  if (node.textContent !== s) node.textContent = s
}
const team = ['Amber', 'Cobalt']
const name = (p: Player) => team[p.team] + ' #' + p.number
const metres = (value: number) => (Math.round(value * 10) / 10).toFixed(1)
const point = (p: Point) => '(' + metres(p.x) + ', ' + metres(p.y) + ') m'
const pace = (v: number) => v.toFixed(1) + ' m/s'
const two = (value: number) => String(value).padStart(2, '0')

function stamp(seconds: number, precise = true) {
  const n = Math.round(seconds * 100)
  return two(Math.floor(n / 6000)) + ':' + two(Math.floor(n / 100) % 60) + (precise ? '.' + two(n % 100) : '')
}

function eventPlayer(event: MatchEvent, players: Player[]) {
  const player = players.find(p => p.id === event.player && p.team === event.team)
  return player ? name(player) : team[event.team]
}

function eventLabel(event: MatchEvent, players: Player[]) {
  const who = eventPlayer(event, players)
  const title = event.restart ?? event.kind
  const action = event.action ? ' (' + event.action + ')' : ''
  return stamp(event.time) + '  ' + who + '  ' + title[0].toUpperCase() + title.slice(1) + action
}

function beliefAt(frame: MatchFrame, i: number) {
  return frame.beliefs.find(b => b.self.id === frame.players[i]?.id)
}

function inspect(frames: MatchFrame[], tick: number, i: number, event?: MatchEvent) {
  const frame = frames[tick], p = frame.players[i], decision = frame.intents[i], boot = frame.boots[i]
  text('tick', 'Tick ' + tick)
  text('action', decision.action)
  text('reason', decision.reason)
  text('move', point(decision.target))
  text('destination', decision.aim ? point(decision.aim) : 'None')
  text('request', pace(decision.swing))
  text('actual', point(frame.ball))
  text('position', point(p))
  text('pace', pace(Math.hypot(p.vx, p.vy)))
  text('plant', ['Left', 'Neither', 'Right'][boot.plant + 1])
  text('boot', point(boot))
  text('swing', pace(boot.swing))

  const belief = beliefAt(frame, i)
  byId('perception').hidden = !belief
  if (belief) {
    const ball = belief.ball
    let sight = 'No ball in view or memory.'
    if (belief.restart) {
      sight = 'Restart spot announced at ' + point(belief.restart.spot) + '.'
      if (belief.restart.waiting) sight += ' Waiting for the whistle.'
    } else if (ball && !ball.age) sight = 'Ball visible at ' + point(ball) + '.'
    else if (ball) {
      const then = frames[tick - Math.round(ball.age * TICK_HZ)]
      const last = then && beliefAt(then, then.players.findIndex(q => q.id === p.id))
      const source = last?.restart ? 'Spot announced' : 'Last seen'
      const where = last?.ball ? ' at ' + point(last.ball) : ''
      sight = source + ' ' + ball.age.toFixed(2) + ' s ago' + where + '. Estimated now at ' + point(ball) + '.'
    }
    if (belief.restrictedPlayer === p.id) {
      sight += ' Another player must touch the ball first.'
    }
    if (belief.recovering) sight += ' Recovering from the last swing.'
    text('sighting', sight)
    const visible = (ally: boolean) => belief.others.filter(q => !q.age && (q.team === p.team) === ally)
      .map(q => '#' + q.number).join(', ') || 'None'
    text('allies', visible(true))
    text('rivals', visible(false))
  }
  text('detail', event ? eventLabel(event, frame.players) + ' at ' + point(event.position) +
    (event.speed === undefined ? '.' : '. Ball speed after contact was ' + pace(event.speed) + '.') : 'No event yet.')
}

// Only an explicit link fixes the seed before the scene is ready. Leave the
// editable default alone and give navigation a turn between short batches.
async function prepare(scene: Promise<Scene>, seed: number) {
  const steps = recordView(seed)
  let initial: () => Match = () => finish(steps)
  let timer = window.setTimeout(advance)
  function advance() {
    try {
      const until = performance.now() + 16
      do {
        const step = steps.next()
        if (step.done) {
          initial = () => step.value
          return
        }
      } while (performance.now() < until)
      timer = window.setTimeout(advance)
    } catch (cause) {
      // Report recording errors through load(), after installing retry controls.
      initial = () => { throw cause }
    }
  }
  try {
    return { view: await scene, initial }
  } finally {
    clearTimeout(timer)
  }
}

export async function mount(createScene: (canvas: HTMLCanvasElement) => Scene | Promise<Scene>) {
  const canvas = byId<HTMLCanvasElement>('pitch')
  const seed = byId<HTMLInputElement>('seed'), seek = byId<HTMLInputElement>('seek')
  const subject = select('subject'), events = select('event'), panel = byId('panel')
  const error = byId('error')
  let view: Scene, run: ReturnType<typeof timeline<Match>>
  let previousReplay: { seed: number, replay: WeakRef<Match> } | undefined
  const camera = select('camera')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const highlights = button('highlights'), clips = byId('clips')
  const manualLink = byId<HTMLInputElement>('frame-link')
  let resume = false
  let goal: MatchEvent | undefined
  let pending = false, last = 0, painted = -1
  const labels = new Map<string, HTMLButtonElement>()
  const hits = new Map<string, Point>()

  const query = new URLSearchParams(location.search)
  const raw = query.get('seed')
  const value = Number(raw)
  const linked = raw?.trim() && Number.isInteger(value) && value >= 0 && value <= Number(seed.max)
  let initial: (() => Match) | undefined
  try {
    const scene = createScene(canvas)
    if (import.meta.env.PROD && linked && scene instanceof Promise) {
      ({ view, initial } = await prepare(scene, value))
    } else view = await scene
  } catch (cause) {
    error.textContent = cause instanceof Error ? cause.message : 'Unable to draw this match.'
    error.hidden = false
    return
  }

  function enable(ready: boolean) {
    for (const id of ['play', 'inspect', 'previous', 'next', 'forward', 'back', 'highlights', 'copy-frame']) button(id).disabled = !ready
    seek.disabled = subject.disabled = select('speed').disabled = events.disabled = !ready
    camera.disabled = !ready || view.flat
    for (const label of labels.values()) label.disabled = !ready
    error.hidden = ready
  }

  function fail(reason: unknown) {
    previousReplay = undefined
    dismiss(false)
    run?.clock.setPaused(true)
    enable(false)
    error.textContent = reason instanceof Error ? reason.message : 'Unable to load this match.'
    text('status', 'Stopped')
  }

  function schedule() {
    if (!pending) requestAnimationFrame(draw)
    pending = true
  }

  function refresh(change: 'frame' | 'player' = 'frame') {
    if (manualLink.value && (panel.hidden || !run.clock.paused || manualLink.value !== frameLink())) {
      manualLink.value = ''
      manualLink.hidden = true
      text('copy-result', 'Copy frame link')
    }
    // A player change can reuse a paused pitch, but never cancel a pending redraw.
    if (change === 'frame' || panel.hidden || !run.clock.paused) painted = -1
    last = performance.now()
    schedule()
  }

  let viewport: Viewport | undefined
  function fit(reason: 'change' | 'resize' = 'change') {
    if (!run || !error.hidden) return
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) {
      viewport = undefined
      return
    }
    // The inspector can resize the pitch without changing which end is up.
    const portrait = innerWidth < .94 * innerHeight
    const pixelRatio = view.flat ? 1 : devicePixelRatio
    // A panel change already fitted the pitch before its resize notification.
    // Controls, a new recording and WebGL restoration still need a fresh draw.
    if (reason === 'resize' && viewport?.width === width && viewport.height === height &&
      viewport.portrait === portrait && viewport.pixelRatio === pixelRatio) return
    viewport = { width, height, portrait, pixelRatio }
    view.fit(viewport, camera.value as Angle, run.replay.frames, run.replay.events)
    byId('numbers').classList.toggle('labelled', !panel.hidden || view.flat || camera.value === 'Tactical')
    refresh()
  }

  function open(show: boolean) {
    panel.hidden = !show
    button('inspect').setAttribute('aria-expanded', String(show))
    // A goal and its restart can share this tick. Keep a paused event selected.
    if (show && !run.clock.paused) run.clock.step(0)
    fit()
  }

  // At phone scale two 44px tap areas can overlap. Resolve a body tap to
  // its nearest player, while preserving direct label and keyboard selection.
  function pick(e: MouseEvent, id: string) {
    if (e.detail && e.target === e.currentTarget) {
      const rect = canvas.getBoundingClientRect()
      let best = Infinity
      for (const [key, p] of hits) {
        const d = Math.hypot(e.clientX - rect.left - p.x, e.clientY - rect.top - p.y)
        if (d < best) { best = d; id = key }
      }
    }
    subject.value = id
    if (panel.hidden || !run.clock.paused) open(true)
    else refresh('player')
  }

  function shirts(players: Player[]) {
    const heads = players.map(p => {
      const body = view.project(p, .9)
      hits.set(p.id, body)
      const offset = Math.max(12, body.y - view.project(p, 2.15).y + 5)
      return { id: p.id, ...body, offset, top: body.y - offset }
    })
    const labelled = byId('numbers').classList.contains('labelled')
    for (const p of heads) {
      const label = labels.get(p.id)!
      label.style.translate = p.x + 'px ' + p.y + 'px'
      label.style.setProperty('--offset', p.offset + 'px')
      if (!labelled) {
        label.firstElementChild!.removeAttribute('style')
        continue
      }
      let dx = 0
      for (const q of heads) {
        if (q === p || p.top < q.top - 18 || p.top > q.y + q.offset + 15) continue
        const side = p.x === q.x ? (p.id > q.id ? 1 : -1) : Math.sign(p.x - q.x)
        dx += side * Math.max(0, 19 - Math.abs(p.x - q.x))
      }
      label.firstElementChild!.setAttribute('style', 'translate: ' + Math.max(-23, Math.min(23, dx)) + 'px')
    }
  }

  function recording(value: number) {
    if (!run || !error.hidden) return recordMatch(value)
    const current = run.replay
    if (current.seed === value) return current
    if (typeof WeakRef === 'undefined') return recordMatch(value)

    // Only the seed varies here. Allow a quick comparison without pinning a second minute.
    const saved = previousReplay?.seed === value ? previousReplay.replay.deref() : undefined
    previousReplay = { seed: current.seed, replay: new WeakRef(current) }
    return saved ?? recordMatch(value)
  }

  function load(value: number, first?: () => Match) {
    try {
      dismiss(false)
      // Even a reused recording needs a fresh clock, event selection and reel.
      const next = timeline(first ? first() : recording(value))
      const { players } = next.replay.frames[0]
      const previous = subject.value
      run = next
      run.clock.setSpeed(Number(select('speed').value))
      seed.value = String(value)
      seek.max = String(run.end)
      text('duration', stamp(run.end / TICK_HZ, false))
      subject.replaceChildren()
      labels.clear()
      hits.clear()
      for (const p of players) {
        subject.add(new Option(name(p), p.id))
        const label = document.createElement('button')
        label.className = p.team ? 'away' : 'home'
        label.setAttribute('aria-label', 'Inspect ' + name(p))
        label.append(document.createElement('span'))
        label.firstElementChild!.textContent = String(p.number)
        label.onclick = e => pick(e, p.id)
        labels.set(p.id, label)
      }
      subject.value = labels.has(previous) ? previous : next.replay.frames[0].restart?.taker ?? players[0].id
      byId('numbers').replaceChildren(...labels.values())
      const marks: HTMLElement[] = []
      events.replaceChildren(new Option('Match events', '-1'))
      events.options[0].disabled = true
      run.replay.events.forEach((e, i) => {
        events.add(new Option(eventLabel(e, players), String(i)))
        if (e.kind !== 'strike' && e.kind !== 'goal') return
        const mark = document.createElement('i')
        mark.style.left = 100 * e.time * TICK_HZ / (run.end || 1) + '%'
        marks.push(mark)
      })
      byId('marks').replaceChildren(...marks)
      enable(true)
      fit()
      last = 0
    } catch (e) { fail(e) }
  }

  function update(frame: MatchFrame, i: number) {
    const { tick, paused } = run.clock
    const index = run.eventIndex(), event = run.replay.events[index]
    const finished = tick === run.end
    const action = finished ? 'Replay' : paused ? 'Play' : 'Pause'
    const play = button('play')
    if (play.getAttribute('aria-label') !== action) {
      play.setAttribute('aria-label', action)
      play.title = action + ' (Space)'
      byId('play-icon').setAttribute('d', paused ? 'M6 3v18l15-9z' : 'M5 4h5v16H5zM14 4h5v16h-5z')
    }
    text('score', frame.score.join(' - '))
    text('status', finished ? 'Full time' : paused ? 'Paused' : 'Playing')
    const control = frame.players.find(p => p.id === frame.control)
    const restart = frame.restart ? team[frame.restart.team] + ' ' + frame.restart.kind : ''
    text('control', restart || (control ? name(control) + ' in control' : 'Loose ball'))
    text('time', stamp(tick / TICK_HZ, !panel.hidden))
    seek.value = String(tick)
    seek.setAttribute('aria-valuetext', (tick / TICK_HZ).toFixed(2) + ' seconds')
    seek.style.setProperty('--percent', 100 * tick / (run.end || 1) + '%')
    events.value = String(index)
    button('previous').disabled = index < 0 || (index === 0 && run.ticks[0] === tick)
    button('next').disabled = index + 1 >= run.replay.events.length
    button('back').disabled = tick === 0
    button('forward').disabled = finished
    const now = tick / TICK_HZ
    goal = run.replay.events.findLast(e => e.kind === 'goal' && e.time <= now && now - e.time < 1.6)
    const notice = byId('notice')
    // A restart can already be in the scoring frame. Give the goal priority.
    const headline = finished ? 'Full time' : goal ? 'Goal' : ''
    const detail = finished ? '' : goal ? eventPlayer(goal, frame.players) : index > 0 ? restart : ''
    notice.toggleAttribute('hidden', !headline && !detail)
    text('headline', headline)
    text('notice-detail', detail)
    const { reel } = run
    const replaying = Boolean(reel)
    if (highlights.classList.contains('replaying') !== replaying) {
      byId('clip-badge').hidden = !replaying
      const label = reel ? 'Back to match' : 'Highlights'
      highlights.classList.toggle('replaying', replaying)
      highlights.setAttribute('aria-label', label)
      highlights.title = label + ' (H)'
      text('clip-label', label)
      byId('clip-icon').setAttribute('d', reel ? 'm10 5-7 7 7 7M3 12h18' : 'M3 6h18v14H3zM3 3h18m-11 7 5 3-5 3z')
    }
    if (reel) text('clip-badge', 'Replay' + (reel.clips.length > 1 ? '  ' + (reel.index + 1) + ' / ' + reel.clips.length : ''))
    if (!panel.hidden) inspect(run.replay.frames, tick, i, event)
    for (const [id, label] of labels) {
      const pressed = String(!panel.hidden && id === subject.value)
      if (label.getAttribute('aria-pressed') !== pressed) label.setAttribute('aria-pressed', pressed)
    }
    dot('spot', !panel.hidden && paused && run.ticks[index] === tick ? event?.position : undefined)
  }

  function dot(id: string, point?: Point, height = 0) {
    const circle = byId(id)
    circle.toggleAttribute('hidden', !point)
    if (!point) return
    const p = view.project(point, height)
    circle.setAttribute('cx', String(p.x))
    circle.setAttribute('cy', String(p.y))
  }

  function line(id: string, from: Point, to?: Point) {
    const path = byId(id)
    path.toggleAttribute('hidden', !to)
    if (!to) return
    const a = view.project(from), b = view.project(to)
    path.setAttribute('x1', String(a.x))
    path.setAttribute('y1', String(a.y))
    path.setAttribute('x2', String(b.x))
    path.setAttribute('y2', String(b.y))
  }

  function draw(now: number) {
    pending = false
    if (!viewport || !error.hidden) return
    try {
      const { clock, replay } = run
      const elapsed = last ? Math.max(0, now - last) : 0
      const clip = run.reel?.index
      run.advance(elapsed)
      if (clip !== run.reel?.index) painted = -1
      const frame = replay.frames[clock.tick], pose = run.pose()
      const i = Math.max(0, frame.players.findIndex(p => p.id === subject.value))
      const playerOnly = clock.paused && painted === clock.tick
      if (!playerOnly) {
        view.draw(pose, elapsed, clock.paused)
        shirts(pose.players)
        if (!view.flat) {
          // Keep the outline centred at the ball even through a cluster of legs.
          const h = pose.ball.z + displayRadius
          const c = view.project(pose.ball, h)
          const r = view.project({ x: pose.ball.x + displayRadius, y: pose.ball.y + displayRadius }, h)
          const radius = Math.max(4.5, Math.abs(r.x - c.x))
          byId('locator').setAttribute('r', String(radius))
          dot('locator', pose.ball, h)
        }
      }
      byId('plan').toggleAttribute('hidden', panel.hidden)
      if (!panel.hidden) {
        const intent = frame.intents[i]
        line('run', pose.players[i], intent.target)
        dot('target', intent.target)
        line('shot', beliefAt(frame, i)?.ball ?? pose.ball, intent.aim)
        dot('aim', intent.aim)
        dot('foot', pose.boots[i])
      }
      if (playerOnly || painted !== clock.tick) update(frame, i)
      // The ball may already be at centre when the screen refreshes. Mark
      // the recorded crossing briefly, even if no refresh landed on it.
      const age = goal ? (pose.tick / TICK_HZ - goal.time) / .45 : 1
      const crossing = age < 1 && panel.hidden && !reducedMotion.matches ? goal?.position : undefined
      dot('crossing', crossing, displayRadius)
      if (crossing) {
        byId('crossing').setAttribute('r', String(9 + age * 23))
        byId('crossing').setAttribute('opacity', String(1 - age))
      }
      painted = clock.tick
      last = last ? now : performance.now()
      if (!clock.paused) schedule()
    } catch (e) { fail(e) }
  }

  function jump(index: number) {
    const event = run.replay.events[index]
    if (!event) return
    run.jump(index)
    if (event.player && labels.has(event.player)) subject.value = event.player
    refresh()
  }

  function go(tick: number) {
    dismiss(false)
    run.seek(tick)
    refresh()
  }

  function frameLink() {
    const url = new URL(location.pathname, location.origin)
    const tick = run.clock.tick, event = run.eventIndex()
    url.searchParams.set('seed', String(run.clock.seed))
    url.searchParams.set('tick', String(tick))
    url.searchParams.set('player', subject.value)
    if (run.ticks[event] === tick) url.searchParams.set('event', String(event))
    if (!view.flat) url.searchParams.set('camera', camera.value)
    return url.href
  }

  button('copy-frame').onclick = async () => {
    if (!run.clock.paused) {
      run.clock.step(0)
      refresh()
    }
    const link = frameLink()
    manualLink.value = link
    try {
      await navigator.clipboard.writeText(link)
      if (manualLink.value === link) {
        manualLink.hidden = true
        text('copy-result', 'Link copied')
      }
    } catch {
      if (manualLink.value !== link) return
      manualLink.hidden = false
      manualLink.select()
      text('copy-result', 'Copy selected text')
    }
  }

  function restoreFrame(query: URLSearchParams) {
    const requested = query.get('tick')
    if (!requested || !/^\d+$/.test(requested) || Number(requested) > run.end) return
    const tick = Number(requested)
    const event = query.get('event')
    const player = query.get('player')
    const atEvent = event && /^\d+$/.test(event) && run.ticks[Number(event)] === tick
    if (atEvent) jump(Number(event))
    else go(tick)
    const selected = player && labels.has(player) ? player : undefined
    if (selected) subject.value = selected
    if (atEvent || selected) open(true)
  }

  function dismiss(restore = true) {
    if (clips.hidden) return
    clips.hidden = true
    highlights.setAttribute('aria-expanded', 'false')
    if (restore && resume) {
      run.clock.setPaused(false)
      refresh()
    }
  }

  function showHighlights() {
    if (run.reel) {
      run.returnToMatch()
      refresh()
      return
    }
    if (!clips.hidden) return dismiss()
    const tick = run.clock.tick
    resume = !run.clock.paused
    run.clock.step(0)
    refresh()
    clips.hidden = false
    highlights.setAttribute('aria-expanded', 'true')
    const play = (ranges: Clip[]) => {
      dismiss(false)
      run.preview(ranges, resume)
      highlights.focus()
      refresh()
    }
    button('reel').disabled = !run.highlights.length
    button('reel').onclick = () => play(run.highlights)
    button('recent').disabled = !tick
    text('recent-label', tick < 5 * TICK_HZ ? 'Replay from kickoff' : 'Replay last 5 seconds')
    button('recent').onclick = () => play([{ start: Math.max(0, tick - 5 * TICK_HZ), end: tick }])
    const list = byId('moments')
    list.replaceChildren()
    for (const clip of run.highlights) {
      if (run.ticks[clip.event] > tick) continue
      const e = run.replay.events[clip.event]
      const item = document.createElement('button')
      const who = document.createElement('span'), what = document.createElement('strong')
      who.textContent = eventPlayer(e, run.replay.frames[run.ticks[clip.event]].players)
      who.className = e.team ? 'away' : 'home'
      what.textContent = e.kind === 'goal' ? 'Goal' : e.kind === 'control' ? 'Turnover' : 'Shot'
      item.append(stamp(e.time, false), who, what)
      item.onclick = () => play([{ start: clip.start, end: Math.min(clip.end, tick) }])
      list.prepend(item)
    }
    clips.scrollTop = 0
    highlights.focus()
  }

  highlights.onclick = showHighlights
  function outside(e: Event) {
    const node = e.target as Node
    if (!clips.contains(node) && !highlights.contains(node)) dismiss()
  }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)

  document.addEventListener('visibilitychange', () => { last = performance.now() })
  button('play').onclick = () => {
    if (!run.clock.paused) run.clock.step(0)
    else {
      if (run.clock.tick === run.end) run.seek(0)
      run.clock.setPaused(false)
    }
    refresh()
  }
  seek.oninput = () => go(seek.valueAsNumber)
  button('back').onclick = () => go(run.clock.tick - 1)
  button('forward').onclick = () => go(run.clock.tick + 1)
  select('speed').onchange = e => {
    run.clock.setSpeed(Number((e.target as HTMLSelectElement).value))
    refresh()
  }
  events.onpointerdown = () => { if (!run.clock.paused) go(run.clock.tick) }
  events.onchange = () => jump(Number(events.value))
  button('previous').onclick = () => {
    const i = run.eventIndex()
    jump(run.ticks[i] === run.clock.tick ? i - 1 : i)
  }
  button('next').onclick = () => jump(run.eventIndex() + 1)
  button('inspect').onclick = () => open(panel.hidden)
  button('close').onclick = () => { open(false); button('inspect').focus() }
  subject.onchange = () => refresh('player')
  camera.onchange = () => fit()
  const full = button('fullscreen')
  full.hidden = !document.fullscreenEnabled
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { full.hidden = true }
  }
  document.addEventListener('fullscreenchange', () => {
    const active = !!document.fullscreenElement
    full.setAttribute('aria-pressed', String(active))
    full.setAttribute('aria-label', active ? 'Exit full screen' : 'Full screen')
    full.title = active ? 'Exit full screen (F)' : 'Full screen (F)'
  })
  byId('replay').onsubmit = event => {
    event.preventDefault()
    load(seed.valueAsNumber)
    if (error.hidden) {
      const url = new URL(location.href)
      url.searchParams.set('seed', seed.value)
      for (const key of ['tick', 'player', 'event', 'camera']) url.searchParams.delete(key)
      history.replaceState(null, '', url)
    }
  }

  document.addEventListener('keydown', e => {
    if (!run || !error.hidden || e.altKey || e.metaKey || e.ctrlKey) return
    if (e.code === 'Escape' && (!clips.hidden || run.reel)) {
      showHighlights()
      highlights.focus()
      return
    }
    if (e.code === 'Escape' && !panel.hidden) return button('close').click()
    if ((e.target as HTMLElement).matches('input,select')) return
    if (e.code === 'Space' && (e.target as HTMLElement).matches('button,a')) return
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') go(run.clock.tick + (e.code === 'ArrowLeft' ? -1 : 1))
    else if (e.code === 'KeyC' && !camera.disabled) {
      camera.selectedIndex = (camera.selectedIndex + 1) % camera.length
      fit()
    } else {
      const ids: Record<string, string> = { Space: 'play', KeyI: 'inspect', F3: 'inspect', KeyF: 'fullscreen', KeyR: 'apply', KeyH: 'highlights' }
      if (!ids[e.code]) return
      button(ids[e.code]).click()
    }
    e.preventDefault()
  })
  try {
    if (reducedMotion.matches) camera.value = 'Wide'
    if (view.flat) {
      camera.replaceChildren(new Option('2D map'))
      camera.title = 'WebGL 2 unavailable. Showing an overhead map.'
    }
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault()
      fail(new Error('The 3D view was interrupted. Reload the page if it does not recover.'))
    })
    canvas.addEventListener('webglcontextrestored', () => { enable(true); fit() })
    const angle = query.get('camera')
    if (!view.flat && angle && Array.from(camera.options).some(o => o.value === angle)) camera.value = angle
    load(linked ? value : seed.valueAsNumber, initial)
    initial = undefined
    if (error.hidden) restoreFrame(query)
    if (import.meta.env.DEV) {
      Object.assign(window, { __MATCH__: {
        getState: () => ({ scenario: run.clock.scenario.id, seed: run.clock.seed,
          paused: run.clock.paused, speed: run.clock.speed, ...structuredClone(run.replay.frames[run.clock.tick]) }),
        pause: () => go(run.clock.tick),
        resume: () => { if (run.clock.paused) button('play').click() },
        step: (ticks = 1) => go(run.clock.tick + ticks),
        restart: (value = run.clock.seed) => load(value),
      } })
    }
    const resize = () => fit('resize')
    new ResizeObserver(resize).observe(canvas)
    window.addEventListener('resize', resize)
    // Moving between displays can change density without resizing the canvas.
    function watchDensity() {
      matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => {
        watchDensity()
        resize()
      }, { once: true })
    }
    if (!view.flat) watchDensity()
  } catch (e) { button('apply').disabled = true; fail(e) }
}
