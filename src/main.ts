import { group } from './button-group.ts'
import './style.css'
import { LOOP_TICKS, sample, scenarios } from './fixtures.ts'
import { Playback } from './playback.ts'
import { possession, recordPossession, startingWorld, decisionTicks, type Sample } from './possession.ts'
import { passTrial, stages } from './pass-policy.ts'
import { magnitude } from './physics/shot.ts'
import { TICK_HZ } from './types.ts'
import { createView, type ViewAngle } from './view.ts'
import { redrawOnRestore } from './webgl-restore.ts'
import { matchPlayers } from './body/match.ts'

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export async function mount() {
  const canvas = document.querySelector('canvas')!
  if (!canvas.getContext('webgl2', {antialias: true})) {
    byId('error').hidden = false
    throw new Error('WebGL 2 unavailable')
  }
  const players = matchPlayers().catch(error => {
    const message = byId('error')
    message.textContent = 'Player motion unavailable. Reload to try again.'
    message.hidden = false
    throw error
  })
  const params = new URLSearchParams(location.search)
  const loadForecast = () => import('./forecast-trial.ts')
  // After valid motion, retry only a failed forecast download, never scene setup.
  const [mixed, view] = await Promise.all([
    params.get('experiment') === '002' ? players.then(() => loadForecast().catch(loadForecast)) : null,
    players.then(cast => createView(canvas, cast)),
  ])
  const variants:readonly string[] = mixed?.variants ?? stages
  const timing = {
    id: 'timing', name: 'Pass timing', viewWidth: possession.viewWidth,
    description: mixed
      ? 'Watch #3 lets #8 reconsider every 0.10 seconds. One look commits to the opening plan. Go now begins the approach immediately. All three face the same defender for this seed.'
      : 'Compare when Amber #8 starts the run-up. Switching policies replays the same start. Scores estimate whether #7 will gain control. Best was selected on validation data.'
  }
  const layouts = [possession, timing, ...scenarios]
  let stageIndex = 0
  const runExperiment = (value:number) => mixed
    ? mixed.forecastTrial(value,mixed.variants[stageIndex])
    : { ...passTrial(value,stages[stageIndex]), looks:undefined }
  let experiment: ReturnType<typeof runExperiment> | undefined
  let trial: Sample[] | undefined
  let viewWidth = possession.viewWidth
  const clock = new Playback(possession, 482917, (scene, tick, seed) =>
    trial ? trial[tick].frame : sample(scene, tick, seed))
  const lesson = byId<HTMLAnchorElement>('lesson')
  const other = byId<HTMLAnchorElement>('other-drill')
  if (mixed) {
    other.textContent = 'Fixed run'
    byId('watch').hidden = true
    lesson.textContent = 'Results'
  }
  const offset = byId<HTMLInputElement>('offset')
  let recordedOffset: number
  const readout = byId('readout')
  const shirts = byId('shirts')
  const seek = byId<HTMLInputElement>('seek')
  const seed = byId<HTMLInputElement>('seed')
  const subject = byId<HTMLSelectElement>('subject')
  const panel = byId('panel')
  const play = byId('play')
  const detailed = byId<HTMLInputElement>('detailed')
  let angle: ViewAngle = 'Wide'
  let last = performance.now()
  let pending = false

  const showLayout = group('layouts', ['3v3', ...layouts.map(s => s.name)], name => {
    if (name === '3v3') return location.assign('/?seed=42')
    load(layouts.find(s => s.name === name)!.id, clock.seed)
    if (experiment) pause(false)
  })
  const showStage = group('stages', variants, selected => {
    stageIndex = variants.indexOf(selected)
    load(timing.id, clock.seed)
    pause(false)
  })
  byId('example').onclick = () => {
    load(timing.id, mixed ? 110719 : 12690)
    pause(false)
  }
  byId('nextSeed').onclick = () => {
    load(timing.id, (clock.seed + 1) >>> 0)
    pause(false)
  }
  const showSpeed = group('speeds', ['0.5×','1×','2×','4×'], value => {
    clock.setSpeed(parseFloat(value))
    showSpeed(value)
  })
  showSpeed('1×')

  function fit() {
    view.fit(viewWidth, angle)
    document.querySelector('#camera span')!.textContent = angle
    schedule()
  }

  detailed.onchange = schedule

  function passer(sample: Sample) {
    return sample.decisions.find(d => d.seen.self.id === 'home-8')!
  }

  function showExperiment(run: ReturnType<typeof runExperiment>, value: number) {
    showStage(variants[stageIndex])
    other.href = mixed ? '/?experiment=001&seed=' + value : '/?experiment=002&seed=' + value
    lesson.href = mixed ? '/results.html' : '/learn.html?seed=' + value
    byId('nextSeed').textContent = 'Seed ' + value + '  →'
    const { choices, scores, selected } = run
    const title = document.createElement('div')
    title.textContent = scores ? 'Est. reception' : 'Options'
    byId('choices').replaceChildren(title, ...(mixed ? [] : choices).map((label, i) => {
      const span = document.createElement('span')
      span.textContent = label + (scores ? '  ' + (scores[i] * 100).toFixed(1) + '%' : '')
      if (i === selected) span.setAttribute('aria-current', 'true')
      return span
    }))
    const { self, position, velocity, others } = passer(run.samples[0]).seen
    const xy = (x: number, y: number) => [x, y].map(n => n.toFixed(1).padStart(5)).join('')
    byId('observed').textContent = [
      '        X    Y      Vx   Vy',
      'Ball' + xy(position.x, position.y) + '   ' + xy(velocity.x, velocity.y),
      ...[self, ...others].map(p => ('#' + p.number).padEnd(4) + xy(p.x, p.y) + '   ' + xy(p.vx, p.vy))
    ].join('\n')
  }

  function load(id: string, value: number) {
    const scene = layouts.find(s => s.id === id)
    if (!scene || !Number.isInteger(value) || value < 0 || value > 0xffffffff) {
      throw new RangeError('Choose a known layout and a 32-bit unsigned seed')
    }
    experiment = scene === timing ? runExperiment(value) : undefined
    byId('timing').hidden = byId('sight').hidden = !experiment
    if (experiment) showExperiment(experiment, value)
    recordedOffset = offset.valueAsNumber
    trial = scene === possession ? recordPossession(startingWorld(value, recordedOffset)) : experiment?.samples
    // Leave the simulated ball free to escape the initial camera bounds.
    viewWidth = scene.viewWidth
    for (const { frame } of trial ?? []) {
      for (const p of [frame.ball, ...frame.players]) {
        viewWidth = Math.max(viewWidth, 2 * (Math.abs(p.x) + 1), 2 * (Math.abs(p.y) + 1) / .66)
      }
    }
    const previous = experiment && clock.scenario !== timing ? 'home-8' : subject.value
    const changed = scene !== clock.scenario
    const seedChanged = value !== clock.seed
    // Only scripted motion and its camera track depend solely on layout and seed.
    if (trial || changed || seedChanged) {
      const frames = trial?.map(s => s.frame) ??
        Array.from({ length: LOOP_TICKS }, (_, i) => sample(scene, i, value))
      view.prepare(frames, !trial)
    }
    if (changed && scene.id === 'full') {
      const requested = params.get('camera')
      angle = requested === 'Wide' || requested === 'Overhead' ? requested : 'Broadcast'
    } else if (changed && angle === 'Broadcast') angle = 'Wide'
    const badge = document.querySelector<HTMLElement>('.badge')!
    badge.textContent = trial ? 'Possession' : 'Motion preview'
    badge.title = trial ? 'Simulated possession' : 'Scripted motion for testing the viewer'
    byId('scripted').hidden = !!trial
    byId('defence').hidden = scene !== possession
    readout.hidden = !trial
    byId('metres').textContent = offset.value + ' m'
    shirts.replaceChildren()
    seek.max = String((trial?.length ?? LOOP_TICKS) - 1)
    seek.setAttribute('aria-label', trial ? 'Seek in possession' : 'Seek in 24-second motion loop')
    document.querySelector('.duration')!.textContent = trial ? '/ ' + ((trial.length - 1) / TICK_HZ).toFixed(2) + ' s' : '/ 00:24'
    rewind(scene, value)
    showLayout(scene.name)
    byId('description').textContent = scene.description
    subject.replaceChildren(new Option('Ball', 'ball'))
    for (const p of clock.snapshot().players) {
      subject.add(new Option(`${p.team ? 'Cobalt' : 'Amber'} · #${p.number}${p.keeper ? ' (GK)' : ''}`, p.id))
      if (trial) {
        const label = document.createElement('span')
        label.textContent = String(p.number)
        label.className = p.team ? 'cobalt' : 'amber'
        shirts.append(label)
      }
    }
    if ([...subject.options].some(o => o.value === previous)) subject.value = previous
    fit()
  }

  function rewind(scene = clock.scenario, value = clock.seed) {
    clock.restart(scene, value, trial && trial.length - 1)
    seek.value = '0'
    seed.value = String(value)
    byId('decision').textContent = ''
    last = performance.now()
  }

  function restart() {
    // Setup changes call load. Also catch a restored slider value without an input event.
    if (!trial || recordedOffset !== offset.valueAsNumber) return load(clock.scenario.id, clock.seed)
    rewind()
    fit()
  }

  function pause(paused: boolean) {
    if (!paused && trial && clock.tick === trial.length - 1) restart()
    clock.setPaused(paused)
    last = performance.now()
    const label = paused ? 'Play' : 'Pause'
    play.setAttribute('aria-label', label)
    play.title = label + ' (Space)'
    byId('play-icon').setAttribute('d', paused ? 'M6 3v18l15-9z' : 'M5 4h5v16H5zM14 4h5v16h-5z')
    schedule()
  }

  function step(ticks = 1) {
    clock.step(ticks)
    pause(true)
  }

  function inspect(open: boolean) {
    panel.hidden = !open
    byId('inspect').setAttribute('aria-expanded', String(open))
    schedule()
  }

  play.onclick = () => pause(!clock.paused)
  byId('reset').onclick = restart
  byId('step').onclick = () => step()
  byId('camera').onclick = () => {
    angle = angle === 'Broadcast' ? 'Wide' : angle === 'Wide' ? 'Overhead' :
      clock.scenario.id === 'full' ? 'Broadcast' : 'Wide'
    fit()
  }
  byId('inspect').onclick = () => inspect(panel.hidden)
  byId('close').onclick = () => inspect(false)
  subject.onchange = schedule
  document.querySelector('form')!.onsubmit = e => {
    e.preventDefault()
    load(clock.scenario.id, seed.valueAsNumber)
    if (experiment) pause(false)
  }
  offset.oninput = () => load(possession.id, clock.seed)
  seek.oninput = () => {
    clock.restart(clock.scenario, clock.seed, trial && trial.length - 1)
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

  function showPossession(current: Sample) {
    const { frame, control, touches, decisions, ball } = current
    const name = (id: string) => {
      const p = frame.players.find(p => p.id === id)!
      return (p.team ? 'Cobalt' : 'Amber') + ' #' + p.number
    }
    const touch = touches.at(-1)
    const waiting = experiment && passer(current).intent.action === 'hold'
    if (experiment?.looks) {
      const shown = experiment.looks.filter(d => decisionTicks[d.index] <= frame.tick)
      const last = shown.at(-1)
      const timing = experiment.choices[last?.start ?? 0]
      const looks = shown.length ? shown.length + (shown.length === 1 ? ' look' : ' looks') + ' · ' : ''
      byId('choices').textContent = looks + (waiting ? 'Planned start ' : 'Started approach at ') + timing
    }
    const status = control ? name(control) + ' · Control'
      : clock.tick === trial!.length - 1 ? 'Loose ball'
      : !touch ? (waiting ? 'Waiting' : 'Approach')
      : name(touch.player) + (touch.action === 'pass' ? ' · Ground pass' : ' · Touch')
    readout.textContent = status + '   /   ' + magnitude(ball.velocity).toFixed(1) + ' m/s'
    if (panel.hidden) return
    const decision = decisions.find(d => d.seen.self.id === subject.value)
    const xy = (p: { x: number, y: number }) => p.x.toFixed(1) + ', ' + p.y.toFixed(1)
    const lines = decision ? [
      'Seen ball  ' + xy(decision.seen.position), 'Intent     ' + decision.intent.action,
      'Move to    ' + xy(decision.intent.target)
    ] : []
    for (const t of touches) {
      lines.push(t.time.toFixed(2) + 's  ' + name(t.player) + (t.action === 'pass' ? ' pass' : ' touch'),
        '       ' + t.before.toFixed(1) + ' → ' + t.after.toFixed(1) + ' m/s')
    }
    byId('decision').textContent = lines.join('\n')
  }

  function schedule() {
    if (!pending) requestAnimationFrame(animate)
    pending = true
  }

  function animate(now: number) {
    const running = !clock.paused
    clock.advance(Math.max(0, now - last))
    if (running && clock.paused) pause(true)
    last = now
    // The current frame also paints the pause triggered at the end of a trial.
    pending = false
    const frame = clock.interpolated()
    view.draw(frame, panel.hidden ? undefined : subject.value, detailed.checked)
    const position = trial ? clock.tick : clock.tick % LOOP_TICKS
    seek.value = String(position)
    seek.style.setProperty('--progress', (position / Number(seek.max)) * 100 + '%')
    byId('time').textContent = trial ? (position / TICK_HZ).toFixed(2) + ' s'
      : '00:' + String(Math.floor(position / TICK_HZ)).padStart(2, '0')
    if (trial) {
      showPossession(trial[position])
      frame.players.forEach((p, i) => {
        const { left, top } = view.project(p.x, p.y)
        const label = shirts.children[i] as HTMLElement
        label.style.left = left + 'px'
        label.style.top = Math.max(16, top - (angle === 'Overhead' ? 31 : 14)) + 'px'
      })
    }
    if (!panel.hidden) {
      const p = frame.players.find(p => p.id === subject.value) ?? frame.ball
      const detail = 'z' in p ? 'Height   ' + p.z.toFixed(2) : 'Facing   ' + Math.round(p.facing * 180 / Math.PI) + '°'
      byId('coords').textContent = [
        'Tick     ' + clock.tick, 'X        ' + p.x.toFixed(2), 'Y        ' + p.y.toFixed(2), detail
      ].join('\n')
    }
    if (!clock.paused) schedule()
  }
  redrawOnRestore(view.renderer, schedule)
  new ResizeObserver(fit).observe(canvas)
  document.addEventListener('visibilitychange', () => { last = performance.now() })
  const requested = Number(params.get('seed'))
  const example = mixed ? 110719 : 12690
  const validSeed = params.has('seed') && Number.isInteger(requested) && requested >= 0 && requested <= 0xffffffff
  if (mixed || params.get('experiment') === '001') load(timing.id, validSeed ? requested : example)
  else load(scenarios.find(scene => scene.id === params.get('layout'))?.id ?? possession.id,
    validSeed ? requested : clock.seed)
  const startTick = Number(params.get('tick'))
  if (!trial && params.has('tick') && Number.isSafeInteger(startTick) && startTick >= 0) step(startTick)
  else pause(false)

  if (import.meta.env.DEV) {
    Object.assign(window, { __MATCH__: {
      getPossession: () => {
        if (!trial) return
        const info = experiment
          ? { timing: { stage: variants[stageIndex], choices: experiment.choices, scores: experiment.scores,
            selected: experiment.selected, observed: passer(trial[0]).seen,
            ...(experiment.looks ? { looks:experiment.looks.filter(d=>decisionTicks[d.index]<=clock.tick) } : {}) } }
          : { defenderY: offset.valueAsNumber }
        return structuredClone({ ...info, ...trial[clock.tick] })
      },
      getState: () => ({ scenario: clock.scenario.id, seed: clock.seed, speed: clock.speed,
        paused: clock.paused, ...clock.snapshot() }),
      pause: () => pause(true),
      resume: () => pause(false),
      step,
      restart: (seed = clock.seed) => load(clock.scenario.id, seed),
      loadScenario: (id: string) => load(id, clock.seed)
    } })
  }
}
