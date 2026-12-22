import { createPlayer, observeRecovery } from './browser-recovery.ts'
import { createWalker, start as walkStart, stop as walkStop } from './browser-walking.ts'
import { walkingControls } from './walking-controls.ts'
import { createChoiceTrial, examples } from './step-choice.ts'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const output = document.querySelector('output')!
const select = (id: string) => document.querySelector<HTMLSelectElement>('#'+id)!
async function start() {
  const player = await createPlayer()
  const { mj, model, data, shoulder } = player
  const { timestep, gravity } = model.opt
  document.querySelector('#model')!.textContent =
    `MuJoCo ${mj.mj_versionString()} / ${model.nu} motors / gravity ${gravity[2]} m/s^2`

  const canvas = document.querySelector('canvas')!
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x101918)
  const camera = new THREE.PerspectiveCamera(40, 1, .02, 60)
  camera.up.set(0, 0, 1)
  camera.position.set(3.25, -1.25, 1.7)
  const orbit = new OrbitControls(camera, canvas)
  orbit.target.set(0, 0, .87)
  orbit.maxPolarAngle = Math.PI / 2
  orbit.update()
  const sun = new THREE.DirectionalLight(0xfff5dc, 2.5)
  sun.position.set(3, -3, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024,1024)
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x698e86, 1.65))
  const grid = new THREE.GridHelper(20, 80, 0x608c80, 0x34534d)
  grid.rotation.x = Math.PI/2
  grid.position.z = .001
  scene.add(grid)
  // Fixed floor markings give a scale even when the camera follows the pelvis.
  const marks: number[] = []
  for (const side of [-1,1]) {
    for (let i=-10; i<=30; i++) {
      const length = i%10===0 ? .16 : i%5===0 ? .09 : .045
      marks.push(i/10,side*.45,.003, i/10,side*(.45+length),.003)
    }
  }
  const ruler = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(marks,3)),
    new THREE.LineBasicMaterial({color:0xa0e6bf}))
  scene.add(ruler)

  // Use MuJoCo's Z-up geometry frames directly, including sole boxes.
  const types = mj.mjtGeom
  const meshes = Array.from({length:model.ngeom}, (_, i) => {
    const [x,y,z] = model.geom_size.slice(3*i,3*i+3)
    let shape: THREE.BufferGeometry
    let color = model.geom_bodyid[i] === shoulder ? 0xff893b : 0xa0e6bf
    switch (model.geom_type[i]) {
      case types.mjGEOM_PLANE.value:
        shape = new THREE.PlaneGeometry(20,20)
        color = 0x1a322e
        break
      case types.mjGEOM_CAPSULE.value:
        shape = new THREE.CapsuleGeometry(x,2*y,10,24).rotateX(Math.PI/2)
        break
      case types.mjGEOM_ELLIPSOID.value:
        shape = new THREE.SphereGeometry(1,32,24).scale(x,y,z)
        color = 0xe6eee5
        break
      case types.mjGEOM_BOX.value:
        shape = new THREE.BoxGeometry(2*x,2*y,2*z)
        color = 0xffd28b
        break
      default: throw Error('Unsupported player geometry')
    }
    const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({color}))
    mesh.matrixAutoUpdate = false
    mesh.castShadow = i !== 0
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  })
  let redraw = true
  orbit.addEventListener('change',()=>{ redraw = true })
  new ResizeObserver(() => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    redraw = true
  }).observe(canvas)

  const toggle = document.querySelector<HTMLButtonElement>('#toggle')!
  const single = document.querySelector<HTMLButtonElement>('#step')!
  const push = document.querySelector<HTMLButtonElement>('#push')!
  const policy = select('policy'), lead = select('lead')
  const params = new URLSearchParams(location.search)
  if (params.get('policy')==='walk') policy.value = 'walk'
  if (params.get('policy')==='choice') policy.value = 'choice'
  if (params.get('lead')==='right') lead.value = '1'
  const walker = createWalker(player)
  const choice = createChoiceTrial(player)
  const choiceCase = select('choice-case'), choiceGrip = select('choice-grip'), choiceArm = select('choice-arm')
  for (const input of examples) choiceCase.add(new Option(input.id+' / '+input.name,String(input.id)))
  const choiceReading = document.querySelector<HTMLElement>('#choice-reading')!
  const stops = walkingControls(walker,timestep,()=>{
    reset()
    previous = performance.now()
    playing = true
  },display)
  let walking = false, disturbed = false, cameraX = 0
  let windowAfterPush: ReturnType<typeof observeRecovery> | undefined
  function step() {
    if (walking) {
      if (stops.advance()) {
        playing = false
        return true
      }
    } else if (policy.value==='choice') {
      choice.advance()
      if (choice.done) {
        playing = false
        return true
      }
    } else if (windowAfterPush) windowAfterPush.advance()
    else player.step()
  }
  let playing = true
  let previous = performance.now()
  let remainder = 0
  function showChoice(result: Element) {
    const {input,arm,elapsed,at,decision,invalid,lowLoadMs,outcomes} = choice.result
    const outcome = (code: string) => code==='S' ? 'stable' : code==='F' ? 'fell' : code==='M' ? 'moving' : 'pending'
    result.textContent = invalid ? 'Invalid trial / '+invalid :
      `5 s: ${outcome(outcomes[0])} | 8 s: ${outcome(outcomes[1])} | Combined load below 20 N: ${lowLoadMs} ms`
    const inputText = input.left ? `Right shoulder at ${input.ms} ms / ${input.left} N s left, ${input.back} N s back`
      : `No push / observe from ${input.ms} ms`
    const time = elapsed<0 ? `${-elapsed} ms to start` : `${elapsed} ms elapsed`
    const request = at===undefined ? 'No step requested' : `First request at +${at} ms`
    const reason = decision ? `${decision.stay ? 'Stay' : 'Step'} / peak sideways ${decision.maxY.toFixed(4)} m/s, minimum forward ${decision.minX.toFixed(4)} m/s`
      : arm!=='choice' ? 'Reference controller' : choice.done ? 'No decision' : 'Monitoring motion'
    choiceReading.textContent = `${inputText} | ${time} | ${request} | ${reason}`
  }
  function display() {
    redraw = true
    const { geom_xmat:r, geom_xpos:p, qpos } = data
    if (walking) {
      // Follow progress without feeding camera motion back to the body.
      const dx = qpos[0]-cameraX
      camera.position.x += dx
      orbit.target.x += dx
      cameraX = qpos[0]
    }
    meshes.forEach((mesh,i) => {
      const j = 9*i, k = 3*i
      mesh.matrix.set(r[j],r[j+1],r[j+2],p[k], r[j+3],r[j+4],r[j+5],p[k+1],
        r[j+6],r[j+7],r[j+8],p[k+2], 0,0,0,1)
      mesh.matrixWorldNeedsUpdate = true
    })
    const loads = player.feet.map(f => f.load.toFixed(0)+' N').join(' / ')
    const slip = player.feet.map(f => f.load >= 20 ? f.slip.toFixed(3) : '-').join(' / ')
    const request = walking ? `Lead: ${lead.selectedOptions[0].text} | Torque clips: ${walker.clipTicks} ticks`
      : policy.value==='choice' && choice.result.decision?.stay ? `${player.lead} step declined`
      : `Step requested: ${player.lead}`
    document.querySelector('#balance')!.textContent =
      `${request} | Chest tilt ${player.tilt.toFixed(1)} deg | Load L/R ${loads} | Slip L/R ${slip} m/s`
    const trial = windowAfterPush?.result
    const result = document.querySelector('#result')!
    if (walking) {
      const phase = walker.cue || data.time+timestep/2>=walkStop ? 'Stop requested' :
        data.time+timestep/2 < walkStart ? 'Preparing' : 'Walking'
      const manual = walker.cue && walker.cue.mode!=='scheduled'
      result.textContent = `${walker.state || phase} / ${disturbed ? 'Pushed' : manual ? 'Manual stop' : 'Scheduled steps'}`
      if (walker.clipTicks) result.textContent += ' / Motor limit reached'
      stops.display(disturbed,Number(select('grip').value)===.85)
    } else if (policy.value==='choice') showChoice(result)
    else result.textContent = trial
      ? `5 s after last push: ${trial.state} | Both soles below 20 N before fall: ${Math.round(1000*trial.unsupported)} ms`
      : 'Ready for a shoulder push'
    toggle.textContent = playing ? 'Pause' : 'Play'
    toggle.disabled = single.disabled = walking && !!walker.state || policy.value==='choice' && choice.done
    push.disabled = policy.value==='choice' || toggle.disabled
    output.textContent = `${data.time.toFixed(3)} s / ${playing ? 'Running' : 'Paused'} / ${data.ncon} contacts / pelvis height ${qpos[2].toFixed(4)} m / lateral ${qpos[1].toFixed(4)} m`
    if (walking) {
      const speed = Math.hypot(...data.qvel.subarray(0,3))
      output.textContent += ` / forward ${qpos[0].toFixed(4)} m / pelvis speed ${speed.toFixed(3)} m/s`
    }
  }
  toggle.onclick = () => {
    playing = !playing
    previous = performance.now()
    display()
  }
  function reset() {
    playing = false
    remainder = 0
    windowAfterPush = undefined
    disturbed = false
    camera.position.x -= cameraX
    orbit.target.x -= cameraX
    cameraX = 0
    const wasWalking = walking
    walking = ruler.visible = policy.value==='walk'
    if (walking !== wasWalking) {
      orbit.target.set(0,0,.87)
      if (walking) camera.position.set(1.15,-2.95,1.42)
      else camera.position.set(3.25,-1.25,1.7)
      orbit.update()
    }
    const comparing = policy.value==='choice'
    document.querySelector('h1')!.textContent = walking ? 'Walk and stop' : comparing ? 'Step or stay' : 'Shoulder recovery'
    document.querySelector<HTMLElement>('#lead-control')!.hidden = !walking
    document.querySelector<HTMLElement>('#walk-info')!.hidden = !walking
    document.querySelector<HTMLElement>('#recovery-info')!.hidden = walking || comparing
    document.querySelector<HTMLElement>('#choice-info')!.hidden = !comparing
    document.querySelector<HTMLElement>('#choice-controls')!.hidden = !comparing
    choiceReading.hidden = !comparing
    if (comparing) {
      const arm = choiceArm.value==='step' || choiceArm.value==='fixed' ? choiceArm.value : 'choice'
      choice.reset(arm,examples[choiceCase.selectedIndex],Number(choiceGrip.value))
    } else player.reset(policy.value === 'step', Number(select('grip').value))
    if (walking) walker.reset(Number(lead.value))
    stops.reset(walking)
    display()
  }
  document.querySelector<HTMLButtonElement>('#reset')!.onclick = reset
  policy.onchange = select('grip').onchange = lead.onchange = reset
  choiceCase.onchange = choiceGrip.onchange = choiceArm.onchange = reset
  single.onclick = () => {
    playing = false
    for (let i = 0; i < Math.round(.1/timestep); i++) if (step()) break
    display()
  }
  push.onclick = () => {
    player.push(Number(select('strength').value)*Number(select('direction').value))
    if (walking) disturbed = true
    else windowAfterPush = observeRecovery(player)
    display()
    if (!playing) output.textContent += ' / Push applied. Play or step to see motion.'
  }
  document.querySelector('nav')!.style.display = 'flex'
  reset()
  playing = true
  display()
  renderer.setAnimationLoop(now => {
    if (playing) {
      remainder += Math.max(0, Math.min(.1,(now-previous)/1000))
      previous = now
      while (remainder >= timestep) {
        remainder -= timestep
        if (step()) break
      }
      display()
    }
    if (redraw) {
      renderer.render(scene,camera)
      redraw = false
    }
  })
}
start().catch(error => {
  output.textContent = String(error)
  console.error(error)
})
