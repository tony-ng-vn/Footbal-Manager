import { checkpointChanged, readHistory } from './training-history.ts'
import { feedDelayed, pollTraining } from './training-poll.ts'
import { bestEpoch, trainingCurve } from './training-curve.ts'
import { drawPossession } from './possession-canvas.ts'
import { rescoreTiming, timingTrial } from './stopping.ts'
import { possession, decisionTicks } from './possession.ts'
import { TICK_HZ } from './types.ts'
import { Playback } from './playback.ts'
import type { Network } from './pass-model.ts'

type Snapshot = { epoch: number, weights: Network, reception: number, bce: number, hits: string }
type Feed = { id: string, epoch: number, total: number, time: number }
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => el<HTMLButtonElement>(id)
const seek = el<HTMLInputElement>('seek')
const epochs = el<HTMLInputElement>('epochs')
const input = el<HTMLInputElement>('seed')
const params = new URLSearchParams(location.search)
const firstSeed = Number(input.min)
const percent = (n: number) => (100 * n).toFixed(1) + '%'
const time = (tick: number) => (tick / TICK_HZ).toFixed(2) + ' s'

let seed = Number(params.get('seed') ?? 110010)
let snapshots: Snapshot[] = []
let curve: ReturnType<typeof trainingCurve>
let best = 0
let feed: Feed | undefined
let follow = true
let trial: ReturnType<typeof timingTrial>
let paint: ReturnType<typeof drawPossession>
let last = performance.now()
let scheduled = 0
const clock = new Playback(possession, 0, (_, tick) => trial.samples[tick].frame)

function decisionAt(tick: number) {
  return trial.decisions.findLastIndex(d => d.tick <= tick)
}

function showDecision(index: number) {
  const { seen, go, tick, scores } = trial.decisions[index]
  const finalWait = !go && tick === decisionTicks.at(-1)
  el('sighting').textContent = 'Decision ' + (index + 1) + ' / ' + trial.decisions.length
  el('action').textContent = go ? 'Go now' : finalWait ? 'Window missed' : 'Wait ' + time(decisionTicks[index + 1] - tick)
  for (const [i, id] of ['go', 'wait'].entries()) {
    const row = el(id)
    row.classList.toggle('chosen', i === (go ? 0 : 1))
    row.querySelector('strong')!.textContent = percent(scores[i])
    row.querySelector<HTMLElement>('.bar div')!.style.width = percent(scores[i])
  }

  // A measurement of the passer’s sighting, not a forecast of the defender’s run.
  const defender = seen.others.find(p => p.team !== seen.self.team)!
  const receiver = seen.others.find(p => p.team === seen.self.team)!
  const dx = receiver.x - seen.position.x, dy = receiver.y - seen.position.y
  const cross = dx * (defender.y - seen.position.y) - dy * (defender.x - seen.position.x)
  el('distance').textContent = (Math.abs(cross) / Math.hypot(dx, dy)).toFixed(2) + ' m'
  el('velocity').textContent = Math.hypot(defender.vx, defender.vy).toFixed(2) + ' m/s'
  el('seenAt').textContent = 'Seen at ' + time(tick)
  for (const [i, marker] of [...el('markers').children].entries()) marker.toggleAttribute('aria-current', i === index)
  button('prev').disabled = !clock.tick
  button('next').disabled = index === trial.decisions.length - 1
}

function render() {
  const tick = clock.tick
  const { control, touches } = trial.samples[tick]
  const index = decisionAt(tick)
  const decision = trial.decisions[index]
  const ended = tick === trial.samples.length - 1
  const missed = trial.stop === decisionTicks.length && tick >= decisionTicks.at(-1)!
  el('outcome').textContent = control === 'home-7' ? '#7 received'
    : control === 'away-3' ? '#3 intercepted'
    : control ? '#8 recovered'
    : ended ? 'Loose ball'
    : touches.some(t => t.action === 'pass') ? 'Pass in play'
    : missed ? 'No approach'
    : decision.go ? '#8 approaching' : '#8 waiting'
  el('time').textContent = time(tick)
  seek.value = String(tick)
  seek.style.setProperty('--playhead', percent(tick / (trial.samples.length - 1)))
  seek.setAttribute('aria-valuetext', time(tick))
  button('play').setAttribute('aria-label', ended ? 'Replay' : clock.paused ? 'Play' : 'Pause')
  el('icon').setAttribute('d', clock.paused ? 'M6 3v18l15-9z' : 'M5 4h5v16H5zM14 4h5v16h-5z')
  showDecision(index)
  paint(clock.interpolated())
}

function animate(now: number) {
  if (!clock.paused) {
    const previous = clock.tick
    clock.advance(Math.max(0, Math.min(250, now - last)))
    last = now
    if (previous !== clock.tick) render()
    else paint(clock.interpolated())
  }
  if (!clock.paused) scheduled = requestAnimationFrame(animate)
}

function play() {
  if (clock.tick === trial.samples.length - 1) clock.restart(possession, clock.seed, clock.tick)
  clock.setPaused(false)
  last = performance.now()
  render()
  cancelAnimationFrame(scheduled)
  scheduled = requestAnimationFrame(animate)
}

function review() {
  follow = false
  button('latest').setAttribute('aria-pressed', 'false')
}

function jump(tick: number) {
  review()
  clock.restart(possession, clock.seed, trial.samples.length - 1)
  clock.step(tick)
  render()
}

button('play').onclick = () => {
  if (clock.paused) play()
  else {
    review()
    clock.setPaused(true)
    render()
  }
}
el<HTMLSelectElement>('speed').onchange = e => clock.setSpeed(Number((e.target as HTMLSelectElement).value))
seek.oninput = () => jump(seek.valueAsNumber)
button('prev').onclick = () => jump(trial.decisions[decisionAt(clock.tick - 1)].tick)
button('next').onclick = () => jump(trial.decisions[decisionAt(clock.tick) + 1].tick)

function example() {
  const model = snapshots[epochs.valueAsNumber].weights
  // The loaded seed fixes the opening and defender's run. Only switch the
  // clock to the requested seed once its trial is ready.
  const rescored = trial && clock.seed === seed ? rescoreTiming(trial, model) : undefined
  trial = rescored ?? timingTrial(seed, model)
  paint = drawPossession(el<HTMLCanvasElement>('field'), trial.samples)
  input.value = String(seed)
  const end = trial.samples.length - 1
  el('duration').textContent = time(end)
  seek.max = String(end)
  el('markers').replaceChildren(...trial.decisions.map(({ tick }) => {
    const mark = document.createElement('i')
    mark.style.left = percent(tick / end)
    return mark
  }))
  clock.restart(possession, seed, end)
  play()
}

el('example').onsubmit = e => {
  e.preventDefault()
  seed = input.valueAsNumber
  example()
}

function trend(selected: Snapshot) {
  const chart = document.querySelector<SVGSVGElement>('#curve')!
  const { min, max } = curve
  const x = (i: number) => 5 + 410 * i / Math.max(1, snapshots.length - 1)
  const y = (v: number) => 65 - 60 * (v - min) / (max - min || 1)
  const path = curve.points(selected.epoch).map(i => x(i) + ',' + y(snapshots[i].reception)).join(' ')
  chart.innerHTML = `<polyline points="${path}" fill="none" stroke="#caff83" stroke-width="2" vector-effect="non-scaling-stroke"/>
    <circle cx="${x(selected.epoch)}" cy="${y(selected.reception)}" r="4" fill="white"/>`
  chart.setAttribute('aria-label', 'Validation from ' + percent(snapshots[0].reception) + ' to ' + percent(snapshots.at(-1)!.reception))
  const delta = (selected.reception - snapshots[0].reception) * 100
  el('delta').textContent = (delta > 0 ? '+' : '') + delta.toFixed(1) + ' percentage points'
}

function validation(index: number) {
  const row = snapshots[index]
  epochs.max = String(snapshots.length - 1)
  epochs.value = String(index)
  button('back').disabled = index === 0
  button('forward').disabled = index === snapshots.length - 1
  button('latest').setAttribute('aria-pressed', String(follow))
  button('latest').textContent = feed!.epoch === feed!.total ? 'Last epoch' : follow ? 'Following live' : 'Follow live'
  button('best').disabled = snapshots.length < 2
  el('epoch').textContent = 'Epoch ' + index
  el('rate').textContent = percent(row.reception)
  const hits = row.hits.split('1').length - 1
  el('count').textContent = hits + ' of ' + row.hits.length + ' passes received'
  trend(row)
}

function select(index: number, latest = false) {
  follow = latest
  validation(index)
  example()
}

epochs.oninput = () => select(epochs.valueAsNumber)
button('back').onclick = () => select(epochs.valueAsNumber - 1)
button('forward').onclick = () => select(epochs.valueAsNumber + 1)
button('latest').onclick = () => select(snapshots.length - 1, true)
button('best').onclick = () => select(best)

function status(message: string) {
  el('state').textContent = message
  el('state').dataset.state = message
}

const monitor = { url: '/stopping/live.json' }
async function readLive(): Promise<Feed | null> {
  const r = await fetch(monitor.url, { cache: 'no-store', signal: AbortSignal.timeout(5000) })
  if (!r.ok) throw new Error('Feed unavailable')
  return r.json()
}

async function poll() {
  try {
    const live = await readLive()
    if (!live) return status('Waiting')
    const changed = feed?.id !== live.id
    if (!changed && live.epoch < snapshots.length - 1) return status('Feed delayed')
    const republished = live.epoch === feed?.epoch && live.time > feed.time
    if (changed || republished || snapshots.length <= live.epoch) {
      const next = await readHistory('/stopping/steps.json', live, changed || republished ? [] : snapshots, monitor)
      if (next === undefined) return
      if (!next) return status('Updating')
      const first = !feed
      const refresh = !follow && checkpointChanged(snapshots, next, epochs.valueAsNumber)
      feed = live
      snapshots = next
      curve = trainingCurve(snapshots.length, 410, i => snapshots[i].reception)
      best = bestEpoch(snapshots, 1).best
      input.max = String(firstSeed + snapshots[0].hits.length - 1)
      if (!Number.isInteger(seed) || seed < firstSeed || seed > Number(input.max)) seed = firstSeed
      el('notice').hidden = true
      el('viewer').hidden = false
      el('progress').textContent = live.epoch + ' / ' + live.total + ' epochs'
      const requested = Number(params.get('epoch'))
      if (first && params.has('epoch') && Number.isInteger(requested) && requested >= 0 && requested <= live.epoch) select(requested)
      else if (changed || follow) select(live.epoch, true)
      else if (refresh) select(epochs.valueAsNumber)
      else validation(epochs.valueAsNumber)
    }
    status(live.epoch === live.total ? 'Training finished' : feedDelayed(live) ? 'Feed delayed' : 'Live')
    return live
  } catch {
    status('Offline')
  }
}

pollTraining(500, async () => {
  const live = await poll()
  // A previous run determines the retry interval, but only a successful read can go idle.
  return live || (feed && { ...feed, retry: true })
})
