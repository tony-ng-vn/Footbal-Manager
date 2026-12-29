import { group } from './button-group.ts'
import { createBallView, type Camera } from './ball-view.ts'
import { redrawOnRestore } from './webgl-restore.ts'
import { BallReplay } from './ball-replay.ts'
import { createContactMap } from './contact-map.ts'
import { magnitude, presets, record } from './physics/shot.ts'
import { DT, type Environment, type Swing } from './physics/types.ts'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const pitch = el<HTMLCanvasElement>('pitch')
const contact = el<HTMLCanvasElement>('contact')
const surface = el<HTMLSelectElement>('surface')
const forecast = el<HTMLInputElement>('forecast')
const seek = el<HTMLInputElement>('seek')
const play = el<HTMLButtonElement>('play')
const prev = el<HTMLButtonElement>('prev')
const step = el<HTMLButtonElement>('step')
const reset = el<HTMLButtonElement>('reset')
const view = pitch.getContext('webgl2', { antialias: true }) ? createBallView(pitch) : null
el('error').hidden = !!view

let swing: Swing = { ...presets.Lofted }
const drawContact = createContactMap(contact, () => swing)
const env: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }
let replay: BallReplay
let camera: Camera = 'Sideline'
let rate = 1
let last = 0
let pending: number | undefined

const presetNames = Object.keys(presets) as (keyof typeof presets)[]
const showPreset = group('presets', presetNames, name => {
  swing = { ...presets[name] }
  load()
})
const cameras: Camera[] = ['Sideline', 'Overhead', 'Follow']
const showCamera = group('cameras', cameras, value => {
  camera = value
  showCamera(camera)
  view?.fit(camera)
  draw()
})
const showSpeed = group('speeds', ['0.25×', '0.5×', '1×', '2×'], value => {
  rate = parseFloat(value)
  showSpeed(value)
})

function fill(input: HTMLInputElement) {
  const progress = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min) || 1)
  input.style.setProperty('--progress', progress * 100 + '%')
}

// Centimetres only at the controls. Positive side points right in the contact view.
function slider(id: keyof Swing | 'crosswind', name: string, min: number, max: number, unit: string) {
  const offset = id === 'side' || id === 'height'
  const label = document.createElement('label')
  const input = document.createElement('input')
  const value = document.createElement('span')
  label.className = 'slider'
  label.htmlFor = input.id = id
  value.setAttribute('aria-hidden', 'true')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = offset ? '0.1' : '1'
  input.oninput = () => {
    if (id === 'crosswind') env.wind.y = input.valueAsNumber
    else swing[id] = input.valueAsNumber / (offset ? 100 : 1)
    load()
  }
  label.append(name, value, input)
  el(offset ? 'offsets' : id === 'crosswind' ? 'wind' : 'swing').append(label)
  return () => {
    const n = id === 'crosswind' ? env.wind.y : swing[id] * (offset ? 100 : 1)
    input.value = n.toFixed(offset ? 1 : 0)
    value.textContent = (n > 0 && min < 0 ? '+' : '') + input.value + unit
    input.setAttribute('aria-valuetext', value.textContent)
    fill(input)
  }
}

const sliders = [
  slider('side', 'Side offset', -12, 12, ' cm'),
  slider('height', 'Height offset', -12, 12, ' cm'),
  slider('speed', 'Foot speed', 1, 30, ' m/s'),
  slider('azimuth', 'Azimuth', -60, 60, '°'),
  slider('elevation', 'Elevation', -45, 45, '°'),
  slider('crosswind', 'Crosswind', -15, 15, ' m/s'),
]

function point(event: PointerEvent) {
  const box = contact.getBoundingClientRect()
  const scale = Math.min(box.width, box.height) / .28
  const offset = (pixels: number) => Math.max(-120, Math.min(120, Math.round(pixels / scale * 1000))) / 1000
  const side = offset(event.clientX - box.left - box.width / 2)
  const height = offset(box.top + box.height / 2 - event.clientY)
  // Another input can change the swing or start playback during a drag.
  if (event.type === 'pointermove' && replay.paused && replay.cursor === 0 &&
      Object.is(side, swing.side) && Object.is(height, swing.height)) return
  swing.side = side
  swing.height = height
  load()
}
contact.onpointerdown = event => {
  contact.setPointerCapture(event.pointerId)
  point(event)
}
contact.onpointermove = event => {
  if (contact.hasPointerCapture(event.pointerId)) point(event)
}
surface.onchange = () => {
  env.surface = surface.value as Environment['surface']
  load()
}

function load() {
  const shot = record(swing, env)
  replay = new BallReplay(shot)
  view?.load(shot)
  drawContact()
  for (const sync of sliders) sync()
  showPreset(presetNames.find(name =>
    (Object.keys(swing) as (keyof Swing)[]).every(key => swing[key] === presets[name][key])))
  const miss = shot.end === 'Miss'
  el('contact-status').textContent = miss ? 'Miss' : 'On ball'
  el('contact-status').classList.toggle('miss', miss)
  el('state').classList.toggle('miss', miss)
  el('launch').textContent = magnitude(replay.frame.velocity).toFixed(1)
  el('spin').textContent = (magnitude(replay.frame.spin) * 30 / Math.PI).toFixed(0)
  el('peak').textContent = shot.peak.toFixed(2)
  el('range').textContent = shot.range.toFixed(1)
  el('bounces').textContent = String(shot.bounces.length)
  el('duration').textContent = (replay.last * DT).toFixed(2)
  seek.max = String(replay.last)
  play.disabled = seek.disabled = miss
  draw()
}

function draw() {
  const { paused, tick, cursor, last, frame, shot } = replay
  const finished = tick === last
  const label = !paused ? 'Pause' : !cursor ? 'Kick' : finished ? 'Replay' : 'Play'
  play.title = label + ' (Space)'
  play.setAttribute('aria-label', label)
  play.querySelector('span')!.textContent = label
  el('icon').setAttribute('d', paused ? 'M6 3v18l15-9z' : 'M5 4h5v16H5zM14 4h5v16h-5z')
  el('state').textContent = finished ? shot.end : paused ? cursor ? 'Paused' : 'Ready'
    : frame.position.z > 0 || frame.velocity.z > 0 ? 'In flight' : 'On turf'
  el('speed-live').textContent = magnitude(frame.velocity).toFixed(1)
  el('height-live').textContent = frame.position.z.toFixed(2)
  el('time').textContent = (tick * DT).toFixed(2)
  el('tick').textContent = 'Tick ' + tick + ' · 120 Hz'
  seek.value = String(tick)
  fill(seek)
  prev.disabled = !tick
  reset.disabled = !cursor
  step.disabled = finished
  view?.draw(cursor, forecast.checked)
  schedule()
}

function toggle() {
  if (replay.paused) replay.play()
  else replay.pause()
  last = performance.now()
  draw()
}

function go(tick: number) {
  replay.seek(tick)
  draw()
}

play.onclick = toggle
reset.onclick = () => go(0)
prev.onclick = () => go(replay.tick - 1)
step.onclick = () => go(replay.tick + 1)
seek.oninput = () => go(seek.valueAsNumber)
forecast.onchange = draw
document.addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey) return
  const target = e.target as HTMLElement
  if (target.matches('select') || (target.matches('input') && e.code !== 'Space')) return
  if (e.code === 'Space' && target.matches('input[type=checkbox]')) return
  const keys: Record<string, () => void> = {
    Space: toggle, ArrowRight: () => step.click(), ArrowLeft: () => prev.click(), KeyR: () => reset.click(),
    KeyC: () => el('cameras').querySelectorAll('button')[(cameras.indexOf(camera) + 1) % cameras.length].click(),
  }
  if (keys[e.code]) {
    e.preventDefault()
    keys[e.code]()
  }
})

function schedule() {
  if (!replay.paused && !document.hidden) {
    pending ??= requestAnimationFrame(animate)
  } else if (pending !== undefined) {
    cancelAnimationFrame(pending)
    pending = undefined
  }
}

function animate(now: number) {
  pending = undefined
  // The first frame timestamp can precede the click that started playback.
  const elapsed = Math.max(0, now - last)
  last += elapsed
  replay.advance(elapsed * rate / 1000)
  draw()
}

showCamera(camera)
showSpeed('1×')
load()
if (view) redrawOnRestore(view.renderer, () => {
  if (replay.paused) draw()
})
new ResizeObserver(() => {
  view?.fit()
  draw()
}).observe(pitch)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) drawContact()
  last = performance.now()
  schedule()
})

if (import.meta.env.DEV) {
  Object.assign(window, { __BALL__: {
    getState: () => structuredClone({
      swing, env, camera, rate, paused: replay.paused, tick: replay.tick, last: replay.last,
      frame: replay.frame, bounces: replay.shot.bounces, end: replay.shot.end,
    }),
    pause: () => { replay.pause(); draw() },
    resume: () => { if (replay.paused) toggle() },
    step: (ticks = 1) => go(replay.tick + ticks),
    seek: go,
  } })
}
