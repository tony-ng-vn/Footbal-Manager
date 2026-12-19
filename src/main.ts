import { LOOP_TICKS, sample, scenarios } from './fixtures.ts'
import { Playback } from './playback.ts'
import { TICK_HZ } from './types.ts'
import { createView } from './view.ts'

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = document.querySelector('canvas')!
if (!canvas.getContext('webgl2', {antialias: true})) {
  byId('error').hidden = false
  throw new Error('WebGL 2 unavailable')
}
const view = createView(canvas)
const clock = new Playback(scenarios[0], 482917, sample)
const seek = byId<HTMLInputElement>('seek')
const seed = byId<HTMLInputElement>('seed')
const subject = byId<HTMLSelectElement>('subject')
const panel = byId('panel')
const play = byId('play')
let overhead = false
let last = performance.now()
let dirty = true

function group(id: string, options: string[], activate: (value: string) => void) {
  const buttons = options.map(value => {
    const button = document.createElement('button')
    button.textContent = value
    button.onclick = () => activate(value)
    byId(id).append(button)
    return button
  })
  return (active: string) => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.textContent === active))
  }
}
const showLayout = group('layouts', scenarios.map(s => s.name), name =>
  load(scenarios.find(s => s.name === name)!.id, clock.seed))
const showSpeed = group('speeds', ['0.5×','1×','2×','4×'], value => {
  clock.setSpeed(parseFloat(value))
  showSpeed(value)
})
showSpeed('1×')

function fit() {
  view.fit(clock.scenario.viewWidth, overhead)
  dirty = true
}

function load(id: string, value: number) {
  const scene = scenarios.find(s => s.id === id)
  if (!scene || !Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new RangeError('Choose a known layout and a 32-bit unsigned seed')
  }
  clock.restart(scene, value)
  last = performance.now()
  showLayout(scene.name)
  seed.value = String(value)
  byId('description').textContent = scene.description
  const previous = subject.value
  subject.replaceChildren(new Option('Ball', 'ball'))
  for (const p of clock.snapshot().players) {
    subject.add(new Option(`${p.team ? 'Cobalt' : 'Amber'} · #${p.number}${p.keeper ? ' (GK)' : ''}`, p.id))
  }
  if ([...subject.options].some(o => o.value === previous)) subject.value = previous
  fit()
}

function pause(paused: boolean) {
  clock.setPaused(paused)
  last = performance.now()
  const label = paused ? 'Play' : 'Pause'
  play.setAttribute('aria-label', label)
  play.title = label + ' (Space)'
  byId('play-icon').setAttribute('d', paused ? 'M6 3v18l15-9z' : 'M5 4h5v16H5zM14 4h5v16h-5z')
  dirty = true
}

function step(ticks = 1) {
  clock.step(ticks)
  pause(true)
}

function inspect(open: boolean) {
  panel.hidden = !open
  byId('inspect').setAttribute('aria-expanded', String(open))
  dirty = true
}

play.onclick = () => pause(!clock.paused)
byId('reset').onclick = () => load(clock.scenario.id, clock.seed)
byId('step').onclick = () => step()
byId('camera').onclick = () => {
  overhead = !overhead
  document.querySelector('#camera span')!.textContent = overhead ? 'Overhead' : 'Tactical'
  fit()
}
byId('inspect').onclick = () => inspect(panel.hidden)
byId('close').onclick = () => inspect(false)
subject.onchange = () => { dirty = true }
document.querySelector('form')!.onsubmit = e => {
  e.preventDefault()
  load(clock.scenario.id, seed.valueAsNumber)
}
seek.max = String(LOOP_TICKS - 1)
seek.oninput = () => {
  clock.restart(clock.scenario, clock.seed)
  step(seek.valueAsNumber)
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') inspect(false)
  if (e.altKey || e.metaKey || e.ctrlKey || (e.target as HTMLElement).matches('input,select')) return
  const binding: Record<string, string> = {
    Space: 'play', ArrowRight: 'step', KeyR: 'reset', KeyC: 'camera', F3: 'inspect'
  }
  if (binding[e.code]) {
    e.preventDefault()
    byId(binding[e.code]).click()
  }
})

function animate(now: number) {
  clock.advance(Math.max(0, now - last))
  last = now
  if (dirty || !clock.paused) {
    const frame = clock.interpolated()
    view.draw(frame, panel.hidden ? undefined : subject.value)
    const position = clock.tick % LOOP_TICKS
    seek.value = String(position)
    seek.style.setProperty('--progress', (position / (LOOP_TICKS - 1)) * 100 + '%')
    byId('time').textContent = '00:' + String(Math.floor(position / TICK_HZ)).padStart(2, '0')
    if (!panel.hidden) {
      const p = frame.players.find(p => p.id === subject.value) ?? frame.ball
      const detail = 'z' in p ? 'Height   ' + p.z.toFixed(2) : 'Facing   ' + Math.round(p.facing * 180 / Math.PI) + '°'
      byId('coords').textContent = [
        'Tick     ' + clock.tick, 'X        ' + p.x.toFixed(2), 'Y        ' + p.y.toFixed(2), detail
      ].join('\n')
    }
    dirty = false
  }
  requestAnimationFrame(animate)
}
new ResizeObserver(fit).observe(canvas)
document.addEventListener('visibilitychange', () => { last = performance.now() })
load('full', clock.seed)
pause(false)
requestAnimationFrame(animate)

if (import.meta.env.DEV) {
  Object.assign(window, { __MATCH__: {
    getState: () => ({ scenario: clock.scenario.id, seed: clock.seed, speed: clock.speed,
      paused: clock.paused, ...clock.snapshot() }),
    pause: () => pause(true),
    resume: () => pause(false),
    step,
    restart: (seed = clock.seed) => load(clock.scenario.id, seed),
    loadScenario: (id: string) => load(id, clock.seed)
  } })
}
