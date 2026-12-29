import { Color } from 'three'
import { TICK_HZ } from '../types.ts'
import { showInspector, fine, stamp } from './inspector.ts'
import { reference, type Fixture } from '../eleven/fixture.ts'
import { lookahead } from '../eleven/playback.ts'
import { Archive, type Packet } from '../eleven/recording.ts'
import workerAsset from '../eleven/worker.ts?worker&url'
import { opening, restoreOpening, type Opening } from './opening.ts'
import { labelShape, shirt } from './shape.ts'
import { matchScene, Playback, presentation } from './presentation.ts'
import type { MatchEvent } from '../small-match/model.ts'
import type { View } from './camera.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('pitch')
const root = $('match'), panel = $('panel'), loading = $('loading')
const overlay = document.querySelector<SVGSVGElement>('#overlay')!
const shape = $('shape'), ring = shape.querySelector('i')!
const labels: HTMLButtonElement[] = []
const play = $('play'), seek = $<HTMLInputElement>('seek'), speed = $<HTMLSelectElement>('speed')
const camera = $<HTMLSelectElement>('camera'), choose = $<HTMLSelectElement>('player')
const inspector = $('inspect'), announcement = $('announcement')
const options = $<HTMLDialogElement>('options'), number = $<HTMLInputElement>('number')
let search: string, config: Fixture, archive: Playback
let setup: Fixture & { viewTick: number }
let previous: { key: string, packets?: Opening, complete?: WeakRef<Playback> } | undefined
let half: number, finish: number
let passage = false
let activeFilm: AbortController | undefined
const clamp = (n: number, end = finish) => Math.min(end, Math.max(0, n))
const set = (id: string, value: string) => { if ($(id).textContent !== value) $(id).textContent = value }
let at: number, paused: boolean
let live: ReturnType<typeof presentation>
const workers = new Map<Worker, { url: URL, started: number, downloaded?: boolean }>()
let workerUrl = new URL(workerAsset, import.meta.url)
let workerTimestamp = 0
// A long-lived page can fill its resource timing buffer. Observe the entry
// download even then, before waiting for imports or the first simulation step.
const workerDownloads = globalThis.PerformanceObserver?.supportedEntryTypes?.includes('resource')
  ? new PerformanceObserver(checkDownloads) : undefined
let retryWorker: ((reason: 'cut' | 'stall') => void) | undefined
let silentMs: number | undefined
let prior = 0, lastInput = performance.now(), failed = false
let graphics: 'lost' | 'restored' | undefined
let graphicsTimeout: number | undefined
// A crossing and the following kickoff can share a tick. Keep the visible
// hold and its remaining display time with the replay return point.
type Hold = { remainingMs: number, goal?: MatchEvent }
let hold: Hold | undefined
let review: { tick: number, paused: boolean, speed: string, camera: string, hold?: Hold } | undefined
let drawn: ReturnType<typeof live.draw> | undefined
let parkWhenHidden = false
let recording: { source: Worker, deferred: boolean } | undefined
let pending = false, changed = true, ready = false, resume = false, lastMark = 0
const halfTime = () => ({ remainingMs: 2500 })
let notice = '', noticeUntil = 0

function stopWorker(source: Worker) {
  if (recording?.source === source) recording = undefined
  workers.delete(source)
  source.terminate()
}

function stopWorkers(keep?: Worker) {
  workerDownloads?.disconnect()
  retryWorker = undefined
  silentMs = undefined
  for (const source of workers.keys()) if (source !== keep) stopWorker(source)
}

function checkDownloads(timing: PerformanceObserverEntryList = performance) {
  // Some browsers report the worker fetch before the first packet. Never
  // time out computation on that signal, or use a previous seed's timing.
  let downloaded = false
  for (const start of workers.values()) {
    const entries = timing.getEntriesByName(start.url.href, 'resource') as PerformanceResourceTiming[]
    if (entries.some(e => e.startTime >= start.started && e.decodedBodySize > 0)) start.downloaded = true
    if (start.downloaded) {
      // A seed change can arrive after the retry loads but before its first packet.
      workerUrl = start.url
      downloaded = true
    }
  }
  return downloaded
}

function freshWorkerUrl() {
  // Chrome can join a request still waiting for headers even after its
  // worker was terminated. Use a distinct cache key for that start.
  const url = new URL(workerAsset, import.meta.url)
  if (import.meta.env.DEV) {
    // Keep Vite's raw worker_file&type=module suffix. Vite strips its
    // timestamp before resolving the module, so retries share one HMR entry.
    workerTimestamp = Math.max(Date.now(), workerTimestamp + 1)
    url.search = '?t=' + workerTimestamp + '&' + url.search.slice(1)
  } else url.searchParams.set('retry', String(performance.now()))
  return url
}

function fail(error: unknown) {
  if (failed) return
  failed = true
  activeFilm?.abort()
  clearTimeout(graphicsTimeout)
  root.dataset.state = 'failed'
  stopWorkers()
  loading.hidden = false
  loading.setAttribute('role', 'alert')
  loading.textContent = 'Match unavailable. ' + (error instanceof Error ? error.message : String(error))
  panel.hidden = true
  console.error(error)
}

function wake() {
  lastInput = performance.now()
  root.classList.remove('quiet')
}

function schedule() {
  if (pending || failed || activeFilm || graphics === 'lost' || !live) return
  pending = true
  requestAnimationFrame(animate)
}

function invalidate() {
  changed = true
  schedule()
}

function syncRecording() {
  if (!recording) return
  // Leave two playable minutes beyond the displayed pause, excluding camera
  // padding. Even at 32x this gives the returning viewer 3.75 seconds of play.
  const defer = paused && ready && !graphics && document.hidden &&
    drawn?.absolute === Math.floor(at) && playableThrough() >= at + 120 * TICK_HZ
  if (recording.deferred === defer) return
  recording.source.postMessage(defer ? 'defer' : 'resume')
  recording.deferred = defer
}

function syncPlayback() {
  if (failed || graphics) return
  // A requested seek can outrun the simulation. Only the displayed last
  // frame ends the match, and moving away from it clears that state.
  const state = drawn?.absolute !== Math.floor(at) || waiting() ? 'buffering'
    : drawn.absolute === finish ? 'finished' : paused ? 'paused' : 'playing'
  if (root.dataset.state !== state) root.dataset.state = state
  syncRecording()
}

function pause(value: boolean) {
  if (!value) {
    // Play starts the clock immediately. A restored hold counts down only
    // after its first visible frame.
    if (hold) prior = 0
    else if (paused && ready) prior = performance.now()
    schedule()
  }
  paused = value
  play.setAttribute('aria-label', paused ? 'Play' : 'Pause')
  syncPlayback()
  wake()
}

const playableThrough = () => passage ? (archive.end >= finish + lookahead ? finish : -1)
  : archive.final ? archive.end : archive.end - lookahead
const waiting = () => at > playableThrough() || (!paused && !hold && at < finish && at === playableThrough())

function go(tick: number, savedHold?: Hold) {
  // Stepping forward to the saved frame behaves like reaching it at speed.
  if (review && tick >= review.tick) return replay()
  at = clamp(tick)
  if (!inspector.hidden) {
    if (at <= playableThrough()) at = archive.traceTick(at)
    if (at > playableThrough()) {
      // Never put a previous player's decision under a new selection.
      overlay.replaceChildren()
      set('role', 'Waiting for ' + fine(at))
      $('readout').replaceChildren()
      $('coach').replaceChildren()
    }
  }
  hold = savedHold
  noticeUntil = 0
  syncPlayback()
  invalidate()
  wake()
}

function replay() {
  if (review) {
    const back = review
    review = undefined
    closeInspection()
    speed.value = back.speed
    camera.value = back.camera
    go(back.tick, back.hold)
    pause(back.paused)
    set('replay', 'Replay')
    return
  }
  if (at < 1) return
  closeInspection()
  review = { tick: at, paused, speed: speed.value, camera: camera.value, hold }
  speed.value = '0.5'
  set('replay', 'Return')
  go(Math.max(at <= half ? 0 : half, at - 10 * TICK_HZ))
  pause(false)
}

function closeInspection() {
  inspector.hidden = true
  overlay.replaceChildren()
  $('inspect-toggle').setAttribute('aria-pressed', 'false')
  invalidate()
}

function inspect(index?: number) {
  pause(true)
  if (index === undefined && inspector.hidden && drawn) {
    const { players, ball } = drawn.pose
    const d = (i: number) => Math.hypot(players[i].x - ball.x, players[i].y - ball.y)
    index = players.reduce((best, _, j) => d(j) < d(best) ? j : best, 0)
  }
  if (index !== undefined) {
    choose.selectedIndex = index
    inspector.scrollTop = 0
    // Only the readout changes when picking another player on a still frame.
    if (!inspector.hidden && !changed) return describe()
  }
  shape.hidden = true
  inspector.hidden = false
  $('inspect-toggle').setAttribute('aria-pressed', 'true')
  if ((review || hold) && at <= playableThrough()) invalidate()
  else go(at)
}

function describe() {
  if (drawn && !inspector.hidden) showInspector({ config, archive, drawn, live, go, goal: hold?.goal })
}

function draw() {
  const area = inspector.hidden ? undefined : overlay.getBoundingClientRect()
  // Keep SVG and WebGL in the same full-screen pixel coordinates.
  if (area) overlay.setAttribute('viewBox', [area.x, area.y, area.width, area.height].join(' '))
  drawn = live.draw(at, camera.value as View, hold?.goal, area)
  const tactical = inspector.hidden && camera.value === 'Tactical'
  if (shape.hidden === tactical) shape.hidden = !tactical
  if (tactical) labelShape(drawn.pose, live.project, labels, ring)
  const { picture, absolute } = drawn
  set('clock', stamp(absolute))
  set('period', hold?.goal ? (absolute <= half ? '1H' : '2H') :
    absolute >= finish && !passage ? 'FT' : hold ? 'HT' : picture.period + 'H')
  set('score', picture.score.join(' - '))
  seek.valueAsNumber = absolute
  seek.style.setProperty('--at', absolute / finish * 100 + '%')
  if (absolute === finish && !hold) pause(true)
  else syncPlayback()
  if (!inspector.hidden) describe()
  changed = false
}

function markGoals(now: number) {
  const absolute = Math.floor(at)
  const past = archive.goals.filter(g => g.tick <= absolute)
  if (lastMark !== past.length) {
    $('marks').replaceChildren(...past.map(({ tick }) => {
      const mark = document.createElement('i')
      mark.style.left = tick / finish * 100 + '%'
      return mark
    }))
    lastMark = past.length
  }
  const last = past.at(-1)
  if (last && absolute - last.tick < 3 * TICK_HZ) {
    notice = 'Goal / ' + config.teams[last.event.team].short
    noticeUntil = now + 250
  }
}

function animate(now: number) {
  if (failed) return
  // A frame can already be queued when the context goes away.
  if (activeFilm || graphics === 'lost' || (graphics && document.hidden)) {
    pending = false
    return
  }
  try {
    const restored = graphics === 'restored'
    if (restored) {
      graphics = undefined
      prior = 0
      if (ready) {
        loading.hidden = true
        panel.hidden = false
        syncPlayback()
      }
    }
    // The browser may have timestamped this frame before the Play input.
    now = Math.max(now, prior)
    const elapsed = prior ? now - prior : 0
    // Start counting only after the pitch is ready. A suspended tab or a
    // blocked renderer cannot spend the entire allowance in one frame.
    if (silentMs !== undefined && !document.hidden) {
      silentMs += Math.min(125, elapsed)
      if (silentMs >= (retryWorker ? 12_000 : 30_000)) {
        if (checkDownloads()) silentMs = undefined
        else if (retryWorker) retryWorker('stall')
        else return fail('The simulation worker did not respond. Reload to try again.')
      }
    }
    const buffered = playableThrough()
    const available = live && buffered >= at
    if (available) {
      if (!inspector.hidden && !review && !hold) at = archive.traceTick(at)
      // The first draw uploads meshes and compiles the material programs.
      // Its callback timestamp predates that work. Start playback on the
      // next display frame so loading time never advances the match.
      if (!ready && drawn) {
        ready = true
        loading.hidden = true
        panel.hidden = false
        performance.mark('match-first-frame')
        pause(paused)
        if (passage && !paused) root.classList.add('quiet')
      } else if (hold) {
        if (!paused) hold.remainingMs -= elapsed
        if (hold.remainingMs <= 0) {
          hold = hold.goal && at === half && !review ? halfTime() : undefined
          changed = true
        }
      } else if (!paused && ready && elapsed > 0 && at < buffered) {
        const next = Math.min(buffered, at + Math.min(125, elapsed) * TICK_HZ * Number(speed.value) / 1000)
        // The simulation can place the kickoff on the very next sample. Show
        // the crossing even if one fast display frame spans the whole play.
        const goal = archive.goals.find(g => g.tick > at && g.tick <= Math.min(next, review?.tick ?? finish,
          at < half ? half : finish))
        // Returning to this crossing will restore its original hold.
        if (goal && goal.event !== review?.hold?.goal) {
          at = goal.tick
          hold = { goal: goal.event, remainingMs: 1100 }
        } else if (!review && at < half && next >= half) {
          at = half
          hold = halfTime()
        } else if (review && next >= review.tick) replay()
        else at = next
        changed = true
      }
      if (changed || !ready) markGoals(now)
    }
    const label = waiting() ? 'Preparing match' : hold?.goal ? notice : review ? 'Replay' : hold ?
      'Half-time / Teams change ends' : at === finish ? (passage ? 'End of passage' : 'Full time') : noticeUntil > now ? notice : ''
    // A banner can move the pitch without resizing it. Settle the layout
    // before projecting, without restarting a goal notice when it expires.
    const hidden = !label
    const visibilityChanged = announcement.hidden !== hidden
    const reframe = visibilityChanged && !inspector.hidden
    if (visibilityChanged) announcement.hidden = hidden
    if (label) set('announcement', label)
    if (available && (changed || !ready || reframe)) {
      draw()
      if (!ready) performance.mark('match-first-submit')
    }
    if (!paused && !review && now - lastInput > 3750 && !options.open) root.classList.add('quiet')
    // Keep the startup watchdog ticking until the first packet. A paused
    // link can then sleep until playable, but still needs its post-draw frame.
    pending = false
    if (!paused || silentMs !== undefined || archive.end < 0 || (available && !ready) || noticeUntil > now) {
      // Like kickoff, the restored frame must upload the scene again.
      prior = restored ? 0 : now
      schedule()
    } else prior = 0
  } catch (error) { fail(error) }
}

function toggle() {
  if (!inspector.hidden) closeInspection()
  if (at >= finish && drawn?.absolute === finish && !hold) go(0)
  pause(!paused)
}

// Suspend only the display clock. The archive stays append-only and review
// cannot change the live seek, inspection, goal hold or replay return point.
async function reviewFilm() {
  if (activeFilm || !ready || !drawn || waiting() || graphics || failed) return
  const controller = activeFilm = new AbortController()
  const dialog = $<HTMLDialogElement>('film-review')
  prior = 0
  try {
    const { openFilm } = await import('./film/room.mjs')
    if (controller.signal.aborted) return
    await openFilm({
      dialog, canvas, live, archive, config, signal: controller.signal,
      at, end: playableThrough(), view: camera.value as View, speed: speed.value,
      player: inspector.hidden ? undefined : choose.value, goal: hold?.goal,
    })
  } catch (error) {
    console.error(error)
    notice = 'Film room unavailable. Reopen to retry.'
    noticeUntil = performance.now() + 4000
  } finally {
    if (activeFilm === controller) {
      activeFilm = undefined
      prior = 0
      wake()
      invalidate()
    }
  }
}

function controls(navigate: (historyReturn: boolean) => void) {
  play.onclick = toggle
  $('back').onclick = () => go(at - 10 * TICK_HZ)
  camera.onchange = () => { closeInspection(); camera.blur() }
  speed.onchange = () => { wake(); speed.blur() }
  seek.max = String(finish)
  seek.oninput = () => {
    const t = seek.valueAsNumber
    if (review) replay()
    go(t)
    pause(true)
  }
  $('replay').onclick = replay
  $('film').onclick = reviewFilm
  $('inspect-toggle').onclick = () => inspector.hidden ? inspect() : closeInspection()
  $('close').onclick = closeInspection
  choose.onchange = () => inspect(choose.selectedIndex)
  $('expand').onclick = () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()
  $('seed').onclick = () => { resume = !paused; pause(true); options.showModal() }
  options.onclose = () => { if (resume && !options.open) pause(false) }
  $('cancel').onclick = () => options.close()
  function newMatch(seed: string) {
    const url = new URL(location.href)
    url.search = '?seed=' + seed + (passage ? '&passage=0' : '')
    try { history.pushState(null, '', url) }
    catch { location.search = url.search; return }
    navigate(false)
  }
  window.addEventListener('popstate', () => { if (search !== location.search) navigate(true) })
  $('new').onclick = () => newMatch(String(crypto.getRandomValues(new Uint32Array(1))[0]))
  $('settings').onsubmit = e => {
    e.preventDefault()
    if (number.valueAsNumber !== config.seed) newMatch(number.value)
    else {
      resume = false
      options.close()
      if (review) replay()
      closeInspection()
      go(0)
      pause(false)
    }
  }
  // A sighting above a shirt can be closer to another player's body.
  overlay.onclick = e => {
    if (e.target instanceof SVGCircleElement && e.target.dataset.player)
      inspect(Number(e.target.dataset.player))
  }
  canvas.onclick = e => {
    let found = -1, gap = 28
    drawn?.pose.players.forEach((p,i) => {
      const q = live.project(p, .95)
      const d = Math.hypot(q.x - e.clientX, q.y - e.clientY)
      if (d < gap) { found = i; gap = d }
    })
    if (found >= 0) inspect(found)
    else if (!inspector.hidden) closeInspection()
    else toggle()
  }
  window.addEventListener('pointermove', wake)
  window.addEventListener('resize', invalidate)
  window.addEventListener('keydown', e => {
    if (activeFilm || !ready || graphics || failed || options.open || e.altKey || e.ctrlKey || e.metaKey) return
    const sliderStep = !inspector.hidden && e.target === seek && e.code.startsWith('Arrow')
    if (!sliderStep && (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)) return
    if (e.code === 'Space') toggle()
    else if (e.code === 'KeyI') $('inspect-toggle').click()
    else if (e.code === 'KeyV') void reviewFilm()
    else if (e.code === 'KeyF') $('expand').click()
    else if (e.code === 'KeyR') replay()
    else if (e.code === 'KeyC') { camera.selectedIndex = (camera.selectedIndex + 1) % camera.length; closeInspection() }
    else if (sliderStep || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      const sign = e.code === 'ArrowLeft' || e.code === 'ArrowDown' ? -1 : 1
      const step = sliderStep || e.shiftKey
      let next = at + sign * (step ? 1 : 10 * TICK_HZ)
      if (!inspector.hidden && step && sign > 0) {
        next = Math.floor(next)
        while (next <= archive.end && archive.traceTick(next) < next) next++
      }
      go(next)
    } else if (e.code === 'Escape' && review) replay()
    else if (e.code === 'Escape') closeInspection()
    else return
    e.preventDefault()
    wake()
  })
}

function startMatch(historyReturn = false) {
  activeFilm?.abort()
  if (silentMs !== undefined && !checkDownloads()) workerUrl = freshWorkerUrl()
  stopWorkers()
  search = location.search
  const args = new URLSearchParams(search)
  config = reference(args.has('seed') ? Number(args.get('seed')) : undefined)
  if (!Number.isSafeInteger(config.seed) || config.seed < 0 || config.seed > 0xffffffff)
    throw new RangeError('Use a whole-number seed from 0 to 4294967295.')
  half = config.halfSeconds * TICK_HZ
  passage = args.has('passage')
  root.classList.toggle('passage', passage)
  finish = passage ? 30 * TICK_HZ - 1 : 2 * half
  at = clamp(Math.round(Number(args.get('tick') ?? args.get('passage')) || 0))
  // Match the full worker input, including the tick that chose the packet stride.
  const next = { ...config, viewTick: at }
  const saved = historyReturn && previous?.key === JSON.stringify(next) ? previous : undefined
  // A completed recording needs no catch-up. Keep the bounded opening as
  // a fallback if the browser reclaims the recording before the return.
  const packets = archive && opening(archive, setup.viewTick)
  const complete = archive?.final && archive.end === 2 * setup.halfSeconds * TICK_HZ && typeof WeakRef !== 'undefined'
    ? new WeakRef(archive) : undefined
  previous = packets || complete ? { key: JSON.stringify(setup), packets, complete } : undefined
  setup = next
  // A passage can have the same worker input but ends after 30 seconds.
  const restored = passage ? undefined : saved?.complete?.deref()
  archive = restored ?? new Playback(config)
  drawn = review = hold = undefined
  ready = resume = false
  prior = noticeUntil = lastMark = 0
  labels.length = 0
  options.close()
  closeInspection()
  shape.hidden = announcement.hidden = panel.hidden = true
  loading.hidden = false
  shape.replaceChildren(ring)
  choose.replaceChildren()
  for (const id of ['role', 'readout', 'coach', 'marks', 'announcement']) $(id).replaceChildren()
  set('replay', 'Replay')
  set('score', '0 - 0')
  set('clock', stamp(0))
  set('period', '1H')
  seek.valueAsNumber = 0
  seek.style.removeProperty('--at')
  seek.style.removeProperty('--ready')
  number.valueAsNumber = config.seed
  set('seed', 'Seed ' + config.seed)
  parkWhenHidden = args.get('park') === '1'
  pause(args.has('tick'))
  for (const mark of ['match-first-submit', 'match-first-frame', 'match-full-time-ready'])
    performance.clearMarks(mark)
  for (const [param, select] of [['camera', camera], ['speed', speed]] as const) {
    const value = args.get(param)
    select.value = value ?? ''
    if (select.selectedIndex < 0) select.value = select === camera ? 'Broadcast' : '1'
  }
  const [home, away] = config.teams
  set('home', home.short)
  set('away', away.short)
  if (archive.final) {
    publish(archive.roster)
    performance.mark('match-full-time-ready')
    return
  }
  if (saved?.packets) for (const packet of restoreOpening(saved.packets)) receive(packet)
  startWorker()
}

function publish(roster: Packet['roster']) {
  if (roster) for (const p of roster) {
    const team = config.teams[p.team]
    const name = team.roster.find(r => r.number === p.number)!.name
    const entry = new Option(team.short + '  ' + p.number + '  ' + name, p.id)
    choose.add(entry)
    labels.push(shirt(shape, p, entry.text, () => inspect(entry.index)))
  }
  seek.max = String(finish)
  seek.style.setProperty('--ready', (Math.min(archive.end, finish) / finish * 100) + '%')
}

function receive(data: Packet) {
  // Graphics recovery already schedules a frame when visible again.
  const pendingSeek = paused && !graphics && at > playableThrough()
  archive.append(data)
  publish(data.roster)
  if (pendingSeek && at <= playableThrough()) schedule()
}

function startWorker(retry?: 'cut' | 'stall') {
  const url = retry === 'stall' ? freshWorkerUrl() : workerUrl
  if (!retry) workerDownloads?.observe({ entryTypes: ['resource'] })
  const started = performance.now()
  const source = new Worker(url, { type: 'module' })
  workers.set(source, { url, started })
  silentMs = import.meta.env.PROD || workerDownloads ? 0 : undefined
  retryWorker = retry ? undefined : startWorker
  // A delivery already queued by the previous worker cannot belong to this archive.
  const active = () => workers.has(source)
  let catchingUp = archive.end < 0 ? undefined : new Archive()
  source.onerror = event => {
    if (!active()) return
    // A failed script fetch can emit a plain Event. Runtime errors use ErrorEvent.
    if (event instanceof ErrorEvent) return fail(event.message || 'The simulation worker could not load.')
    stopWorker(source)
    if (workers.size) {
      // The download timing may have belonged to the worker that failed.
      silentMs ??= 0
      return
    }
    if (!retryWorker) return fail('The simulation worker could not load.')
    try { retryWorker('cut') }
    catch (error) { fail(error) }
  }
  source.addEventListener('messageerror', () => {
    if (active()) fail('Could not read the match recording. Reload to try again.')
  })
  source.onmessage = ({ data }: MessageEvent<Packet | { error: string }>) => {
    if (!active()) return
    if ((catchingUp ?? archive).end < 0) {
      // Let either attempt win and reuse its working URL on seed changes.
      workerUrl = url
      stopWorkers(source)
    }
    try {
      if ('error' in data) return fail(data.error)
      if (catchingUp) {
        // Validate the new worker from tick zero, without publishing the same
        // roster, goals, or turns twice. Only join at a whole packet boundary.
        catchingUp.append(data)
        if (data.final || data.count !== archive.packets[0].count)
          throw new Error('Inconsistent match recording length.')
        if (catchingUp.end === archive.end) catchingUp = undefined
        return
      }
      receive(data)
      if (data.final) {
        performance.mark('match-full-time-ready')
        stopWorker(source)
      } else if (passage && archive.end >= finish + lookahead) {
        // Keep normal camera and contact padding through the last visible
        // tick. This bounded capture never manufactures a full-time event.
        stopWorker(source)
      }
      // Only a worker still extending the live archive can wait for demand.
      if (parkWhenHidden && active()) {
        recording ??= { source, deferred: false }
        syncRecording()
      }
    } catch (error) { fail(error) }
  }
  source.postMessage(setup)
}

function watchGraphics() {
  const status = loading.querySelector('span')!
  const preparing = status.textContent
  function checkGraphics() {
    clearTimeout(graphicsTimeout)
    if (failed) return
    syncRecording()
    if (document.hidden) return
    if (graphics === 'lost') {
      graphicsTimeout = window.setTimeout(() => fail('The graphics device did not recover. Reload the match.'), 15_000)
    } else if (graphics === 'restored') invalidate()
  }
  document.addEventListener('visibilitychange', checkGraphics)
  canvas.addEventListener('webglcontextlost', event => {
    // The context can be lost while the players load, before Three listens.
    event.preventDefault()
    if (failed) return
    graphics = 'lost'
    activeFilm?.abort()
    root.dataset.state = 'buffering'
    panel.hidden = true
    status.textContent = 'Waiting for graphics to recover. Reload if the pitch does not return.'
    loading.hidden = false
    checkGraphics()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    if (failed || graphics !== 'lost') return
    graphics = 'restored'
    status.textContent = preparing
    checkGraphics()
  })
}

async function boot() {
  startMatch()
  if (failed) return
  watchGraphics()
  const scene = await matchScene(canvas, config.pitch).catch(async error => {
    // Three cannot construct a renderer on a lost context. Retry just the
    // scene once, keeping the original worker and its recording.
    if (failed || !canvas.getContext('webgl2')?.isContextLost()) throw error
    await new Promise<void>(resolve => canvas.addEventListener('webglcontextrestored', () => resolve(), { once: true }))
    if (!failed) return matchScene(canvas, config.pitch)
  })
  if (failed || !scene) return
  // Three rebuilds its GL state on restore, including the default background.
  const clearColor = scene.renderer.getClearColor(new Color())
  canvas.addEventListener('webglcontextrestored', () => scene.renderer.setClearColor(clearColor))
  live = presentation(scene, archive, config)
  controls(historyReturn => {
    if (failed) return location.reload()
    try {
      startMatch(historyReturn)
      live = presentation(scene, archive, config)
    } catch (error) { fail(error) }
  })
  schedule()
}

boot().catch(fail)
