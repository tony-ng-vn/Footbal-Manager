import type { AnimationClip } from 'three'
import { DT } from '../physics/types.ts'
import { ready } from './detail.ts'
import { makeClips } from './animation.ts'
import type { Input, Point } from './controller.ts'
import { defaultLook, kits, skinTones, type Kit, type Look } from './footballer.ts'
import { actions, loadMovements, type Movements } from './movement.ts'
import { loadRecordings } from './recordings.ts'
import { Session, formation } from './session.ts'
import { createBodyView, type CameraName, type Review } from './view.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const input = (id: string) => $<HTMLInputElement>(id)
const select = (id: string) => $<HTMLSelectElement>(id)
const canvas = document.querySelector('canvas')!
const dialog = document.querySelector('dialog')!
const movement = select('movement')
const speed = input('speed')
const seek = input('seek')
const recording = select('recording')

function range(slider: HTMLInputElement) {
  const fraction = (+slider.value-Number(slider.min))/(+slider.max-Number(slider.min)||1)
  slider.style.setProperty('--fill',100*fraction+'%')
}
function buttons(id: string) {
  return Array.from($(id).querySelectorAll('button'))
}
function pressed(id: string, selected: string) {
  for (const b of buttons(id)) b.setAttribute('aria-pressed',String((b.value||b.textContent.trim())===selected))
}

function init(motion: Movements) {
  const view = createBodyView(canvas,makeClips(motion))
  let session = new Session(motion)
  let review: Review | undefined
  let recordings: AnimationClip[] | undefined
  let pendingReview: { requested: boolean } | undefined
  let rate = 1, elapsed = 0, playing = true, dirty = true
  let pending: number | undefined
  let previous = 0, reported = 0
  let lastDraw: number | undefined
  const frames: number[] = []
  let camera: CameraName = 'Orbit'
  let population = 1
  const keys = new Set<string>()
  let kick = false, started = 0
  let target: Point | undefined
  const look = { ...defaultLook }
  const lastFrame = () => review ? review.clip.tracks[0].times.length-1 : session.last
  const current = () => review ? review.frame : session.world.tick

  function schedule() {
    if (pending===undefined && !document.hidden) pending = requestAnimationFrame(loop)
  }

  function invalidate() {
    dirty = true
    schedule()
  }

  function setCamera(name: CameraName) {
    camera = name
    if (name==='Broadcast') setPitch(true)
    view.setCamera(name)
    pressed('cameras',name)
    invalidate()
  }
  function setPitch(enabled: boolean) {
    view.setPitch(enabled)
    $('pitch').setAttribute('aria-pressed',String(enabled))
    $('stage').classList.toggle('turf',enabled)
    invalidate()
  }
  for (const b of buttons('cameras')) b.onclick = () => setCamera(b.textContent.trim() as CameraName)
  $('fit').onclick = () => setCamera(camera)
  $('pitch').onclick = () => setPitch(!view.pitch)
  view.controls.addEventListener('change',invalidate)
  canvas.addEventListener('webglcontextrestored',invalidate)
  new ResizeObserver(() => { view.fit(); invalidate() }).observe(canvas)

  const swatches = ['shirt','shorts','socks','print'] as const
  $('custom').onclick = () => {
    const panel = $('colours')
    panel.hidden = !panel.hidden
    $('custom').setAttribute('aria-expanded',String(!panel.hidden))
    $('custom').textContent = panel.hidden?'Edit colors':'Done'
  }
  for (const part of swatches) input(part).oninput = () => {
    look.colours = {...(look.colours ?? kits[look.kit]),[part]:input(part).value}
    dress()
  }
  function dress() {
    view.dress(look)
    pressed('skin',String(look.skin))
    pressed('kits',look.colours?'':look.kit)
    for (const k of swatches) input(k).value = (look.colours ?? kits[look.kit])[k]
    input('number').value = String(look.number)
    invalidate()
  }
  for (const name of Object.keys(kits) as Kit[]) {
    const b = document.createElement('button')
    b.value = name
    b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path fill="${kits[name].shirt}" d="M11 3 3 6 0 14l6 3 2-4v16h16V13l2 4 6-3-3-8-8-3a5.5 5.5 0 0 1-10 0"/>
      <path fill="#000" opacity=".16" d="m3 6 5 7-2 4-6-3zm26 0-5 7 2 4 6-3zM8 27h16v2H8z"/>
      <path fill="#fff" opacity=".4" d="M11 3q5 5 10 0-5 9-10 0"/>
    </svg>${name}`
    b.onclick = () => { look.kit = name; delete look.colours; dress() }
    $('kits').append(b)
  }
  skinTones.forEach((color,i) => {
    const b = document.createElement('button')
    b.setAttribute('aria-label','Skin tone '+(i+1))
    b.style.background = color
    b.value = String(i)
    b.onclick = () => { look.skin = i; dress() }
    $('skin').append(b)
  })
  function number(n: number) {
    look.number = Math.min(99,Math.max(0,Math.round(n)))
    dress()
  }
  $('number').onchange = () => number(Number(input('number').value))
  $('decrease').onclick = () => number(look.number-1)
  $('increase').onclick = () => number(look.number+1)
  $('hair').onchange = () => { look.hair = select('hair').value as Look['hair']; dress() }
  $('contacts').onchange = $('bones').onchange = () => {
    const contacts = input('contacts').checked
    view.guides(input('bones').checked,contacts)
    $('feet').hidden = !contacts
    invalidate()
  }
  dress()

  // Update bounds immediately. A user may seek to End on a new recording
  // before the next WebGL frame has made it to the screen.
  function timeline() {
    const tick = current()
    seek.min = String(review?0:session.first)
    seek.max = String(lastFrame())
    seek.value = String(tick)
    range(seek)
    $('time').textContent = (tick*DT).toFixed(2)+' s'
    $('frame').textContent = 'F '+(tick+1)
    $<HTMLButtonElement>('prev').disabled = tick===+seek.min
    $<HTMLButtonElement>('next').disabled = !!review && tick===lastFrame()
  }

  function play(enabled: boolean) {
    if (enabled && review && review.frame===lastFrame()) review.frame = 0
    previous = performance.now()
    if (playing && !enabled) {
      frames.length = 0
      lastDraw = undefined
      $('fps').textContent = 'Paused'
      $('ms').textContent = '\u2013 ms'
      $('graph').setAttribute('points','')
    } else if (!playing && enabled) {
      reported = previous
      $('fps').textContent = '\u2013 fps'
    }
    playing = enabled
    elapsed = 0
    timeline()
    $('state').classList.toggle('paused',!playing)
    $('play').setAttribute('aria-label',playing?'Pause':'Play')
    $('play-icon').setAttribute('d',playing?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 4v16l14-8z')
    invalidate()
  }

  function reset() {
    if (review) review.frame = 0
    else {
      session = new Session(motion)
      target = undefined
      keys.clear()
      started = 0
      kick = movement.value==='Kick'
    }
    play(playing)
  }

  function move(point?: Point) {
    movement.value = 'Free'
    target = point
    session.branch()
    if (!playing) play(true)
    else invalidate()
  }
  function shoot() {
    move()
    kick = true
  }
  function place(point?: Point) {
    session.place(point)
    invalidate()
  }
  function showSpeed() {
    range(speed)
    $('metres').textContent = (+speed.value).toFixed(1)+' m/s'
  }
  speed.oninput = () => { session.branch(); showSpeed(); invalidate() }
  showSpeed()
  function demonstrate() {
    const choice = movement.value
    target = undefined
    keys.clear()
    session.branch()
    started = session.world.tick
    if (choice==='Kick') {
      // The menu rehearses a stationary kick. The Kick button always uses the
      // current live ball and may miss it.
      reset()
    } else if (choice==='Walk' || choice==='Jog' || choice==='Sprint' ||
               choice==='SideLeft' || choice==='SideRight' || choice==='Stop') {
      const track = motion.tracks[choice==='Stop'?'Jog':choice]
      speed.value = (track.stride/track.duration).toFixed(1)
      showSpeed()
    }
    play(true)
  }
  movement.onchange = demonstrate
  $('kick').onclick = shoot
  $('place').onclick = () => place()

  function squad(count: number) {
    population = count
    view.squad(count)
    pressed('players',String(count))
    $('crowd').hidden = count===1
    if (count>1) {
      setCamera('Broadcast')
      if (session.world.player.speed<.1 && !review) {
        movement.value = 'Jog'
        demonstrate()
      }
    } else setCamera('Orbit')
    invalidate()
  }
  for (const b of buttons('players')) b.onclick = () => squad(+b.textContent)

  function chooseRecording() {
    const clip = recordings!.find(c=>c.name===recording.value)!
    review = {clip,frame:0}
    play(playing)
  }
  recording.onchange = chooseRecording
  async function switchMode(inspect: boolean) {
    // The first activation owns the load. Later clicks only change its destination.
    if (pendingReview) {
      if (pendingReview.requested!==inspect) {
        pendingReview.requested = inspect
        $('status').hidden = !inspect
      }
      return
    }
    if (inspect===!!review) return
    if (inspect) {
      if (!recordings) {
        pendingReview = {requested:true}
        $('status').hidden = false
        $('status').textContent = 'Fitting recordings…'
        try {
          recordings = await loadRecordings()
          if (!pendingReview.requested) return
        } catch (error) {
          if (pendingReview.requested) throw error
          return
        } finally {
          pendingReview = undefined
        }
        $('status').hidden = true
      }
      if (population>1) squad(1)
      chooseRecording()
      setCamera('Front')
    } else {
      review = undefined
      setCamera('Orbit')
    }
    keys.clear()
    for (const el of document.querySelectorAll<HTMLElement>('.live')) el.hidden = inspect
    for (const el of document.querySelectorAll<HTMLElement>('.recorded')) el.hidden = !inspect
    $('sandbox').setAttribute('aria-pressed',String(!inspect))
    $('review').setAttribute('aria-pressed',String(inspect))
    play(playing)
  }
  $('review').onclick = () => switchMode(true).catch(failed)
  $('sandbox').onclick = () => switchMode(false)

  function command(): Input {
    const p = session.world.player
    const choice = movement.value
    const held = (code: string) => Number(keys.has(code))
    const x = held('KeyD')-held('KeyA'), y = held('KeyW')-held('KeyS')
    const side = held('KeyQ')-held('KeyE') || (choice==='SideLeft'?1:choice==='SideRight'?-1:0)
    const input: Input = {speed:keys.has('ShiftLeft')||keys.has('ShiftRight')?7.5:+speed.value,kick}
    kick = false
    if (x||y) input.direction = view.relative(x,y)
    else if (side) {
      input.direction = {x:Math.sin(p.facing)*side,y:-Math.cos(p.facing)*side}
      input.strafe = true
    } else if (choice==='Turn') input.turn = 2.4
    else if (['Walk','Jog','Sprint'].includes(choice) || (choice==='Stop' && (session.world.tick-started)*DT<1.5)) {
      input.direction = {x:Math.cos(p.facing),y:Math.sin(p.facing)}
    } else if (target) {
      if (Math.hypot(p.x-target.x,p.y-target.y)<.012) target = undefined
      input.target = target
    }
    return input
  }

  function advance(ticks: number) {
    if (review) {
      review.frame = Math.min(lastFrame(),review.frame+ticks)
      if (review.frame===lastFrame()) play(false)
    } else {
      for (let i=0;i<ticks;i++) session.advance(command())
    }
    invalidate()
  }

  function jump(frame: number) {
    play(false)
    if (review) review.frame = Math.max(0,Math.min(frame,lastFrame()))
    else session.seek(frame)
    timeline()
  }

  $('reset').onclick = reset
  $('play').onclick = () => play(!playing)
  $('prev').onclick = () => jump(current()-1)
  $('next').onclick = () => { play(false); advance(1); timeline() }
  seek.oninput = () => jump(+seek.value)
  for (const b of buttons('rates')) b.onclick = () => {
    rate = parseFloat(b.textContent)
    pressed('rates',b.textContent)
  }

  let down: PointerEvent | undefined
  canvas.addEventListener('pointerdown',e => { down = e.isPrimary && e.button===0 ? e : undefined })
  canvas.addEventListener('pointermove',e => {
    if (down && Math.hypot(down.clientX-e.clientX,down.clientY-e.clientY)>5) down = undefined
  })
  canvas.addEventListener('pointercancel',() => { down = undefined })
  canvas.addEventListener('pointerup',e => {
    if (!down || down.pointerId!==e.pointerId || review) return
    down = undefined
    const point = view.pick(e.clientX,e.clientY)
    if (!point) return
    if (e.shiftKey) place(point)
    else move(point)
  })
  $('help').onclick = () => { keys.clear(); dialog.showModal() }
  $('close').onclick = () => dialog.close()
  document.addEventListener('keydown',e => {
    if (e.altKey || e.ctrlKey || e.metaKey || dialog.open) return
    if (e.target instanceof HTMLSelectElement || (e.target instanceof HTMLInputElement &&
      (e.target.type==='number' || e.code.startsWith('Arrow') || e.code==='Space'))) return
    if (e.key==='?') $('help').click()
    const hotkeys: Record<string,string> = { Space:'play', KeyR:'reset', ArrowRight:'next', ArrowLeft:'prev' }
    if (!review) Object.assign(hotkeys,{KeyK:'kick',KeyB:'place'})
    if (e.code==='KeyC' && !e.repeat) {
      const cameras = buttons('cameras')
      cameras[(cameras.findIndex(b=>b.ariaPressed==='true')+1)%cameras.length].click()
    } else if (e.code in hotkeys) {
      e.preventDefault()
      if (!e.repeat || e.code.startsWith('Arrow')) $(hotkeys[e.code]).click()
    } else if (!review && ['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)) {
      if (e.repeat) return
      keys.add(e.code)
      if (!e.code.startsWith('Shift')) move()
    }
  })
  document.addEventListener('keyup',e => keys.delete(e.code))
  window.addEventListener('blur',() => keys.clear())
  document.addEventListener('visibilitychange',() => {
    previous = performance.now()
    lastDraw = undefined
    if (document.hidden) {
      if (pending!==undefined) cancelAnimationFrame(pending)
      pending = undefined
    } else if (playing || dirty) invalidate()
  })

  function render() {
    const {world} = session
    const {player:p,touch} = world
    view.moveTarget(target)
    view.update(world,review,formation(motion,p,population))
    view.draw()
    if (review) {
      $('action').textContent = review.clip.name
      $('pace').textContent = (lastFrame()*DT).toFixed(2)+' s'
      $('clipFrame').textContent = (review.frame+1)+' / '+(lastFrame()+1)
    } else {
      const main = actions.reduce((a,b)=>p.weights[b]>p.weights[a]?b:a)
      $('action').textContent = p.pending ? 'Braking' : p.kick>=0 ? 'Kick' :
        Math.abs(p.turnRate)>.5 && p.speed<.6 ? 'Turning' : p.acceleration < -4 ? 'Stopping' :
        main==='SideLeft' ? 'Sidestep left' : main==='SideRight' ? 'Sidestep right' : main
      $('pace').textContent = p.speed.toFixed(1)+' m/s'
    }
    $('touch').hidden = !!review || !touch || world.tick-touch.tick>2/DT
    if (touch) $('touch').textContent = touch.side+' boot · Ball '+touch.speed.toFixed(1)+' m/s'
    for (const [i,b] of Array.from($('feet').children).entries()) b.classList.toggle('plant',view.supported[i])
    timeline()
    dirty = false
  }

  function loop(now: number) {
    // A frame timestamp can precede the click that resumed playback.
    const delta = Math.max(0,now-previous)
    previous += delta
    if (playing) {
      elapsed += Math.min(.25,delta*.001)*rate
      const ticks = Math.floor(elapsed/DT)
      elapsed -= ticks*DT
      if (ticks>0) advance(ticks)
    }
    // Keep the frame pending through render. Following the player can fire
    // a controls change that this draw already includes.
    if (dirty) {
      render()
      if (playing) report(now)
    }
    pending = undefined
    if (playing) schedule()
  }

  function report(now: number) {
    if (lastDraw!==undefined && now>lastDraw) {
      frames.push(now-lastDraw)
      if (frames.length>40) frames.shift()
    }
    lastDraw = now
    if (frames.length && now-reported>500) {
      const mean = frames.reduce((a,b)=>a+b,0)/frames.length
      $('fps').textContent = Math.round(1000/mean)+' fps'
      $('ms').textContent = mean.toFixed(1)+' ms'
      $('graph').setAttribute('points',frames.map((dt,i)=>i+','+(18-Math.min(16,8*dt/mean))).join(' '))
      reported = now
    }
  }

  $('status').hidden = true
  render()
  previous = reported = performance.now()
  invalidate()
  if (import.meta.env.DEV) Object.assign(window,{__BODY__:{
    getState: () => structuredClone({world:session.world,playing,rate,camera,look,population,
      recording:review?.clip.name,frame:current(),last:lastFrame(),support:view.supported,target}),
    pause: () => play(false), resume: () => play(true), reset, render,
    step(ticks=1) { play(false); advance(ticks); render() },
    seek(tick: number) { jump(tick); render() },
    view,
  }})
}

function failed(e: unknown) {
  $('status').hidden = false
  $('status').textContent = e instanceof Error ? e.message : 'Check that WebGL 2 is available.'
  console.error(e)
}
Promise.all([loadMovements(),ready]).then(([motion])=>init(motion)).catch(failed)
