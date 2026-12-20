import { TICK_HZ } from '../types.ts'
import { reference } from '../eleven/match.ts'
import { Archive, traceStep, type Packet } from '../eleven/recording.ts'
import { presentation } from './presentation.ts'
import type { MatchEvent } from '../small-match/model.ts'
import type { View } from './camera.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('pitch')
const root = $('match'), panel = $('panel'), loading = $('loading'), overlay = document.getElementById('overlay')!
const play = $('play'), seek = $<HTMLInputElement>('seek'), speed = $<HTMLSelectElement>('speed')
const camera = $<HTMLSelectElement>('camera'), choose = $<HTMLSelectElement>('player')
const inspector = $('inspect'), announcement = $('announcement')
const options = $<HTMLDialogElement>('options'), number = $<HTMLInputElement>('number')
const args = new URLSearchParams(location.search)
const initial = args.has('seed') ? Number(args.get('seed')) : undefined
const archive = new Archive()
const config = reference(initial)
const half = config.halfSeconds * TICK_HZ, finish = 2 * half
const clamp = (n: number, end = finish) => Math.min(end, Math.max(0, n))
const delay = (t: number) => Math.floor(t).toString().padStart(2, '0')
const stamp = (tick: number) => delay(tick / TICK_HZ / 60) + ':' + delay(tick / TICK_HZ % 60)
const fine = (tick: number) => stamp(tick) + '.' + delay(tick % TICK_HZ * (100 / TICK_HZ))
const set = (id: string, value: string) => { if ($(id).textContent !== value) $(id).textContent = value }
let at = clamp(Math.round(Number(args.get('tick')) || 0))
let paused = args.has('tick')
let live: Awaited<ReturnType<typeof presentation>>
let worker: Worker
let prior = 0, lastInput = performance.now(), failed = false
let review: { tick: number, paused: boolean, speed: string, camera: string } | undefined
let drawn: ReturnType<typeof live.draw> | undefined
let changed = true, ready = false, resume = false, halfUntil = 0, lastMark = 0
const goals: { tick: number, event: MatchEvent }[] = []
let heldGoal: { until: number, event: MatchEvent } | undefined
let notice = '', noticeUntil = 0

function fail(error: unknown) {
  failed = true
  root.dataset.state = 'failed'
  worker?.terminate()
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

function syncPlayback() {
  if (failed) return
  // A requested seek can outrun the simulation. Only the displayed last
  // frame ends the match, and moving away from it clears that state.
  const state = drawn?.absolute !== Math.floor(at) ? 'buffering'
    : drawn.absolute === finish ? 'finished' : paused ? 'paused' : 'playing'
  if (root.dataset.state !== state) root.dataset.state = state
}

function pause(value: boolean) {
  paused = value
  play.setAttribute('aria-label', paused ? 'Play' : 'Pause')
  syncPlayback()
  wake()
}

function go(tick: number) {
  at = clamp(tick)
  halfUntil = 0
  heldGoal = undefined
  noticeUntil = 0
  syncPlayback()
  changed = true
  wake()
}

function replay() {
  if (review) {
    const back = review
    review = undefined
    speed.value = back.speed
    camera.value = back.camera
    go(back.tick)
    pause(back.paused)
    set('replay', 'Replay')
    return
  }
  if (at < 1) return
  closeInspection()
  review = { tick: at, paused, speed: speed.value, camera: camera.value }
  speed.value = '0.5'
  set('replay', 'Return')
  go(Math.max(at < half ? 0 : half, at - 10 * TICK_HZ))
  pause(false)
}

function closeInspection() {
  inspector.hidden = true
  overlay.replaceChildren()
  $('inspect-toggle').setAttribute('aria-pressed', 'false')
  changed = true
}

function inspect(index?: number) {
  if (review) replay()
  pause(true)
  if (index === undefined && inspector.hidden && drawn) {
    const { players, ball } = drawn.pose
    const d = (i: number) => Math.hypot(players[i].x - ball.x, players[i].y - ball.y)
    index = players.reduce((best, _, j) => d(j) < d(best) ? j : best, 0)
  }
  if (index !== undefined) choose.selectedIndex = index
  inspector.hidden = false
  $('inspect-toggle').setAttribute('aria-pressed', 'true')
  go(Math.floor(at / traceStep) * traceStep)
}

function describe() {
  if (!drawn || inspector.hidden) return
  const { absolute, pose } = drawn
  const i = choose.selectedIndex
  const p = pose.players[i], mind = archive.inspect(absolute, i)
  const team = config.teams[p.team]
  const role = team.plan.roles.find(r => r.number === p.number)!
  const seen = mind.tracks.filter(t => t.age === 0)
  const lost = mind.tracks.filter(t => t.age > 0)
  const track = mind.ball
  const ball = !track ? 'Out of sight' : track.age ? 'Last seen ' + track.age.toFixed(2) + ' s ago' : 'In sight'
  set('role', team.name + ' / ' + role.duty.replace('-', ' ') + ' / ' + fine(mind.tick))
  function section(id: string, title: string, lines: string[]) {
    const heading = document.createElement('strong')
    heading.textContent = title
    $(id).replaceChildren(heading, ...lines.map(line => {
      const item = document.createElement('p')
      item.textContent = line
      return item
    }))
  }
  const glance = mind.gaze === undefined ? undefined : mind.gaze - p.facing
  const yaw = glance === undefined ? undefined :
    Math.round(Math.atan2(Math.sin(glance), Math.cos(glance)) * 180 / Math.PI)
  const attempt = mind.swing > 0 ? ' Requested swing ' + mind.swing.toFixed(1) + ' m/s.' : ''
  const actual = archive.events.findLast(e => e.player === p.id && (e.kind === 'strike' || e.kind === 'touch')
    && e.time * TICK_HZ <= absolute)
  const recent = !actual ? 'No recorded touch yet.' :
    'Last ' + actual.kind + ' at ' + fine(Math.round(actual.time * TICK_HZ)) + '.'
  section('readout', mind.action[0].toUpperCase() + mind.action.slice(1), [
    mind.reason + attempt, 'Ball / ' + ball + '. ' + seen.length + ' players visible, ' + lost.length + ' remembered.',
    ...(yaw === undefined ? [] : [yaw === 0 ? 'Looking straight ahead.'
      : 'Looking ' + Math.abs(yaw) + ' deg ' + (yaw < 0 ? 'left' : 'right') + ' of the body.']),
    ...(lost.length ? ['Last seen / ' + lost.slice(0,4).map(q =>
      config.teams[q.team].short + ' ' + q.number + ' (' + q.age.toFixed(2) + ' s)').join(', ')] : []),
    recent,
  ])
  const last = archive.changes.findLast(c => c.team === p.team && c.tick <= absolute)
  section('coach', 'From the touchline', last ? [
    stamp(last.tick) + ' / ' + last.key + ' ' + last.before + ' to ' + last.after + ' m. ' + last.evidence,
    'Next change available at ' + stamp(last.cooldownUntil) + '.',
  ] : ['Opening instructions in effect.'])
  const start = live.project(p)
  const to = live.project(mind.aim ?? mind.target)
  const dot = (x: number, y: number, r: number, color: string) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke-width="2" stroke="' + color + '"/>'
  overlay.innerHTML = dot(start.x, start.y, 11, 'white') + dot(to.x, to.y, 4, '#ffed92') +
    '<path stroke="#ffed92" stroke-width="1.5" stroke-dasharray="5 4" d="M' + start.x + ' ' + start.y + 'L' + to.x + ' ' + to.y + '"/>' +
    seen.map(t => {
      const q = pose.players.find(r => r.id === t.id)!
      const point = live.project(q, 2.15)
      return dot(point.x, point.y, 2, '#fff')
    }).join('')
}

function draw(now: number) {
  drawn = live.draw(at, camera.value as View, heldGoal?.event)
  const { picture, absolute } = drawn
  set('clock', stamp(absolute))
  set('period', heldGoal ? (absolute <= half ? '1H' : '2H') :
    absolute >= finish ? 'FT' : halfUntil > now ? 'HT' : picture.period + 'H')
  set('score', picture.score.join(' - '))
  seek.valueAsNumber = absolute
  seek.style.setProperty('--at', absolute / finish * 100 + '%')
  const past = goals.filter(g => g.tick <= absolute)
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
  if (absolute === finish && !heldGoal) pause(true)
  else syncPlayback()
  if (!inspector.hidden) describe()
  changed = false
}

function animate(now: number) {
  if (failed) return
  try {
    const elapsed = prior ? Math.min(125, now - prior) : 0
    prior = now
    const buffered = archive.final ? archive.end : archive.end - 2 * TICK_HZ
    if (live && buffered >= at) {
      // The first draw uploads meshes and compiles the material programs.
      // Its callback timestamp predates that work. Start playback on the
      // next display frame so loading time never advances the match.
      if (!ready && drawn) {
        ready = true
        loading.hidden = true
        panel.hidden = false
        performance.mark('match-first-frame')
        pause(paused)
      } else if (heldGoal) {
        if (!paused && now >= heldGoal.until) {
          heldGoal = undefined
          if (at === half && !review) halfUntil = now + 2500
          changed = true
        }
      } else if (!paused && halfUntil <= now && ready) {
        const next = Math.min(buffered, at + elapsed * TICK_HZ * Number(speed.value) / 1000)
        // The simulation can place the kickoff on the very next sample. Show
        // the crossing even if one fast display frame spans the whole play.
        const goal = goals.find(g => g.tick > at && g.tick <= Math.min(next, review?.tick ?? finish,
          at < half ? half : finish))
        if (goal) {
          at = goal.tick
          heldGoal = { event: goal.event, until: now + 1100 }
        } else if (!review && at < half && next >= half) {
          at = half
          halfUntil = now + 2500
        } else if (review && next >= review.tick) replay()
        else at = next
        changed = true
      }
      if (changed || !ready) draw(now)
      if (!ready) performance.mark('match-first-submit')
    }
    const label = buffered < at ? 'Preparing match' : heldGoal ? notice : review ? 'Replay' : halfUntil > now ?
      'Half-time / Teams change ends' : at === finish ? 'Full time' : noticeUntil > now ? notice : ''
    announcement.hidden = !label
    if (label) set('announcement', label)
    if (!paused && !review && now - lastInput > 3750 && !options.open) root.classList.add('quiet')
    requestAnimationFrame(animate)
  } catch (error) { fail(error) }
}

function toggle() {
  closeInspection()
  if (at >= finish) go(0)
  pause(!paused)
}

function controls() {
  play.onclick = toggle
  $('back').onclick = () => { if (review) replay(); go(at - 10 * TICK_HZ) }
  camera.onchange = () => { changed = true; camera.blur() }
  speed.onchange = () => { wake(); speed.blur() }
  seek.max = String(finish)
  seek.oninput = () => {
    const t = seek.valueAsNumber
    if (review) replay()
    go(t)
    if (!inspector.hidden) inspect()
    pause(true)
  }
  $('replay').onclick = replay
  $('inspect-toggle').onclick = () => inspector.hidden ? inspect() : closeInspection()
  $('close').onclick = closeInspection
  choose.onchange = () => inspect(choose.selectedIndex)
  $('expand').onclick = () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()
  number.valueAsNumber = config.seed
  set('seed', 'Seed ' + config.seed)
  $('seed').onclick = () => { resume = !paused; pause(true); options.showModal() }
  options.onclose = () => { if (resume) pause(false) }
  $('cancel').onclick = () => options.close()
  $('new').onclick = () => { location.search = '?seed=' + crypto.getRandomValues(new Uint32Array(1))[0] }
  $('settings').onsubmit = e => {
    e.preventDefault()
    if (number.valueAsNumber !== config.seed) location.search = '?seed=' + number.value
    else {
      resume = false
      options.close()
      if (review) replay()
      closeInspection()
      go(0)
      pause(false)
    }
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
  window.addEventListener('resize', () => { changed = true })
  window.addEventListener('keydown', e => {
    if (!ready || options.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return
    if (e.code === 'Space') toggle()
    else if (e.code === 'KeyI') $('inspect-toggle').click()
    else if (e.code === 'KeyF') $('expand').click()
    else if (e.code === 'KeyR') replay()
    else if (e.code === 'KeyC') { camera.selectedIndex = (camera.selectedIndex + 1) % camera.length; changed = true }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      const sign = e.code === 'ArrowLeft' ? -1 : 1
      go(at + sign * (e.shiftKey ? 1 : 10 * TICK_HZ))
      if (!inspector.hidden) inspect()
    } else if (e.code === 'Escape' && review) replay()
    else if (e.code === 'Escape') closeInspection()
    else return
    e.preventDefault()
    wake()
  })
}

async function boot() {
  if (!Number.isSafeInteger(config.seed) || config.seed < 0 || config.seed > 0xffffffff)
    throw new RangeError('Use a whole-number seed from 0 to 4294967295.')
  for (const [param, select] of [['camera', camera], ['speed', speed]] as const) {
    const value = args.get(param)
    if (value && [...select.options].some(o => o.value === value)) select.value = value
  }
  const [home, away] = config.teams
  set('home', home.short)
  set('away', away.short)
  controls()
  worker = new Worker(new URL('../eleven/worker.ts', import.meta.url), { type: 'module' })
  worker.onerror = event => fail(event.message || 'The simulation worker could not load.')
  worker.onmessage = ({ data }: MessageEvent<Packet | { error: string }>) => {
    if ('error' in data) return fail(data.error)
    try {
      archive.append(data)
      if (data.roster) for (const p of data.roster) {
        const team = config.teams[p.team]
        const name = team.roster.find(r => r.number === p.number)!.name
        choose.add(new Option(team.short + '  ' + p.number + '  ' + name, p.id))
      }
      for (const e of data.events) if (e.kind === 'goal') goals.push({ tick: Math.ceil(e.time * TICK_HZ - 1e-9), event: e })
      seek.style.setProperty('--ready', (archive.end / finish * 100) + '%')
      if (data.final) {
        performance.mark('match-full-time-ready')
        worker.terminate()
      }
    } catch (error) { fail(error) }
  }
  worker.postMessage(config)
  canvas.addEventListener('webglcontextlost', () => fail('The graphics device lost its context. Reload to resume.'))
  live = await presentation(canvas, archive, config)
  requestAnimationFrame(animate)
}

boot().catch(fail)
