import * as T from 'three'
import { matchPlayers, skyAndRed } from '../../src/body/match.ts'
import { soleHeight } from '../../src/body/boots.ts'
import { sides } from '../../src/body/rig.ts'
import { build, controller, rig, sin, cos, atan2, hypot, PI, wrap, abs, min, max } from './motion.ts'
import { advancePath, path, recording, scripts, tape, type Cue } from './path.ts'
const $ = (id: string) => document.getElementById(id) as HTMLInputElement
const main = document.querySelector('main')!,
  canvas = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setScissorTest(true)
const scenarios = $('scenario') as unknown as HTMLSelectElement
for (const name in scripts) scenarios.add(new Option(name))
const camera = new T.PerspectiveCamera(37, 1, 0.03, 100)
let yaw = 0.93,
  elevation = 0.21,
  zoom = 1,
  solo = -1,
  playing = true,
  index = 0,
  credit = 0
const keys = new Set<string>()
let goal: T.Vector3 | undefined
const line = (color: number) => new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color }))
function ground() {
  const scene = new T.Scene()
  scene.background = new T.Color(0xcadfdc)
  scene.fog = new T.Fog(0xcadfdc, 12, 42)
  const light = new T.DirectionalLight(0xfff4db, 2.25)
  light.position.set(4, 7, 3)
  scene.add(light, new T.HemisphereLight(0xffffff, 0xa1b8a6, 1.8))
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#488257'
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.fillStyle = '#508b5c'
  ctx.fillRect(0, 0, 512, 1024)
  let seed = 79
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 170000; i++) {
    ctx.fillStyle = rand() < 0.5 ? '#ffffff10' : '#09261422'
    ctx.fillRect(rand() * 1024, rand() * 1024, 1, 4)
  }
  ctx.fillStyle = '#e5f5dc52'
  for (let i = 0; i < 1024; i += 128) {
    ctx.fillRect(i, 0, 1, 1024)
    ctx.fillRect(0, i, 1024, 1)
  }
  ctx.fillStyle = '#f6ffebce'
  ctx.fillRect(56, 0, 8, 1024)
  ctx.fillRect(0, 56, 1024, 8)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(32, 32)
  tex.anisotropy = 4
  const pitch = new T.Mesh(new T.PlaneGeometry(256, 256), new T.MeshBasicMaterial({ map: tex }))
  pitch.rotation.x = -PI / 2
  scene.add(pitch)
  return scene
}
await build()
const views = await Promise.all(
  ['A  /  Current', 'B  /  Enhanced animation', 'C  /  Motion matching'].map(async (name, m) => {
    const scene = ground(),
      actor = await matchPlayers(skyAndRed)
    scene.add(actor.group)
    const panel = document.createElement('section')
    panel.innerHTML = '<button title="Toggle fullscreen">' + name + '  [+]</button><pre hidden></pre>'
    main.append(panel)
    panel.querySelector('button')!.onclick = async () => {
      if (document.fullscreenElement) await document.exitFullscreen()
      else {
        solo = m
        await main.requestFullscreen()
      }
    }
    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 48),
      new T.MeshBasicMaterial({ color: 0x092018, transparent: true, opacity: 0.29 }),
    )
    shadow.rotation.x = -PI / 2
    shadow.scale.set(0.37, 0.29, 1)
    const ball = new T.Mesh(
      new T.IcosahedronGeometry(0.11, 2),
      new T.MeshStandardMaterial({ color: 0xfff5cf, flatShading: true }),
    )
    ball.add(
      new T.LineSegments(
        new T.EdgesGeometry(new T.IcosahedronGeometry(0.111, 1)),
        new T.LineBasicMaterial({ color: 0x303337 }),
      ),
    )
    const dots = sides.map(() => {
      const dot = new T.Mesh(
        new T.RingGeometry(0.095, 0.12, 24),
        new T.MeshBasicMaterial({ color: 0x95ff44, depthTest: false }),
      )
      dot.rotation.x = -PI / 2
      return dot
    })
    const actual = line(0x1cdbff),
      intent = line(0xffdd4c)
    scene.add(shadow, ball, ...dots, actual, intent)
    return { scene, actor, panel, shadow, ball, dots, actual, intent }
  }),
)
let cues: Cue[] = [],
  live = false
function prepare(m: number, count = 1, method = m) {
  const { scene, actor, panel, shadow, ball, dots, actual, intent } = views[m]
  const points = path(cues, $('mode').value.startsWith('Natural') ? method : 0),
    rec = recording(points, cues, count)
  actor.prepare(rec.frames, false, rec.events.length ? { events: rec.events, radius: 0.11 } : undefined)
  actor.update(rec.pose(0), camera, 600, true)
  const meshes = actor.group.children as T.SkinnedMesh[],
    mesh = meshes[0],
    j = rig(mesh)
  const motors = method ? meshes.map((mesh) => controller(mesh, method)) : []
  const helper = new T.SkeletonHelper(mesh)
  helper.material instanceof T.LineBasicMaterial && (helper.material.depthTest = false)
  helper.renderOrder = 10
  scene.add(helper)
  const pre = panel.querySelector('pre')!
  const prev = sides.map(() => new T.Vector3()),
    grounded = [false, false],
    rot = mesh.skeleton.bones.map((b) => b.quaternion.clone())
  const stats = {
    drift: 0,
    pairs: 0,
    depth: 0,
    air: 0,
    snap: 0,
    cpu: 0,
    frames: 0,
    miss: [] as number[],
    stops: [] as number[],
    turn: [] as number[],
    response: [] as number[],
  }
  let id = 'Match',
    start = -1,
    stop = -1,
    turnAt = -1
  function append() {
    points.push(
      advancePath(cues.at(-1)!, $('mode').value.startsWith('Natural') ? method : 0, points.at(-1)),
    )
    rec.balls.push({ x: 1000, y: 1000, z: 0 })
    if (!method && (points.length - 1) % 3 === 0) {
      rec.frames.push(rec.pose(points.length - 1))
      actor.prepare(rec.frames, false)
    }
  }
  function step(i: number, measure = true) {
    const p = points[i],
      before = performance.now()
    if (!method) actor.update(rec.pose(i), camera, 600, true)
    else
      for (const [n, motor] of motors.entries())
        id = motor(
          n ? { ...p, x: p.x + (n % 6) * 1.5, z: p.z + Math.floor(n / 6) * 2 } : p,
          i,
          rec.balls[i],
        )
    const ms = performance.now() - before
    if (!measure) return ms
    stats.cpu += ms
    stats.frames++
    mesh.updateMatrixWorld()
    const b = rec.balls[i]
    ball.position.set(b.x, 0.11, b.y)
    shadow.position.set(p.x, 0.005, p.z)
    let air = 10,
      miss = 100
    sides.forEach((s, k) => {
      const foot = j[s + 'Foot'],
        toe = j[s + 'ToeBase'],
        low = soleHeight(s, foot, toe),
        v = new T.Vector3(0, -0.08, 0.045).applyMatrix4(foot.matrixWorld)
      const planted = low < 0.025
      if (planted && grounded[k]) {
        stats.pairs++
        stats.drift += hypot(v.x - prev[k].x, v.z - prev[k].z) * 60
      }
      prev[k].copy(v)
      grounded[k] = planted
      dots[k].position.set(v.x, 0.012, v.z)
      air = min(air, low)
      stats.depth = max(stats.depth, -low)
      for (const z of [-0.025, 0.04, 0.1, 0.15])
        miss = min(
          miss,
          max(
            0,
            new T.Vector3(0, -0.035, z).applyMatrix4(foot.matrixWorld).distanceTo(ball.position) - 0.16,
          ),
        )
    })
    if (air > 0.035) stats.air++
    if (cues[i].event) stats.miss.push(miss)
    mesh.skeleton.bones.forEach((b, k) => {
      if (i) stats.snap = max(stats.snap, (b.quaternion.angleTo(rot[k]) * 180) / PI)
      rot[k].copy(b.quaternion)
    })
    const last = points[i - 1]
    if (last && (last.dx !== p.dx || last.dz !== p.dz)) {
      start = i
      if (!hypot(p.dx, p.dz)) stop = i
      if (abs(wrap(p.face - last.face)) > 0.2) turnAt = i + 29
    }
    if (i === turnAt) stats.turn.push((abs(wrap(points[i - 29].face - p.h)) * 180) / PI)
    if (start >= 0 && hypot(p.v - points[start - 1].v, p.w - points[start - 1].w) > 0.25) {
      stats.response.push(((i - start + 1) * 1000) / 60)
      start = -1
    }
    if (stop >= 0 && p.s < 0.05) {
      stats.stops.push(hypot(p.x - points[stop - 1].x, p.z - points[stop - 1].z))
      stop = -1
    }
    return ms
  }
  function draw(i: number) {
    const p = points[i]
    helper.visible = $('bones').checked
    dots.forEach((d, k) => (d.visible = $('feet').checked && grounded[k]))
    actual.visible = $('trail').checked
    intent.visible = $('intent').checked
    if (actual.visible) {
      actual.geometry.dispose()
      actual.geometry = new T.BufferGeometry().setFromPoints(
        points.slice(max(0, i - 90), i + 1).map((t) => new T.Vector3(t.x, 0.02, t.z)),
      )
    }
    if (intent.visible)
      intent.geometry.setFromPoints([
        new T.Vector3(p.x, 0.025, p.z),
        new T.Vector3(p.x + p.dx, 0.025, p.z + p.dz),
      ])
    pre.hidden = !$('stats').checked
    if (!pre.hidden)
      pre.textContent = [
        id,
        'Speed ' + p.s.toFixed(2) + ' m/s',
        'Plant drift ' + (stats.drift / max(1, stats.pairs)).toFixed(2) + ' m/s',
        'Max sink ' + (stats.depth * 1000).toFixed(1) + ' mm',
        'Air ' + Math.round((stats.air / stats.frames) * 100) + '%',
        'Max joint ' + stats.snap.toFixed(1) + ' deg',
        'Response ' + (stats.response.at(-1)?.toFixed(0) ?? '-') + ' ms',
        'Stop ' + (stats.stops.at(-1)?.toFixed(2) ?? '-') + ' m',
        'Turn @0.5s ' + (stats.turn.at(-1)?.toFixed(1) ?? '-') + ' deg',
        'Ball gap ' + (stats.miss.at(-1)?.toFixed(3) ?? '-') + ' m',
        'CPU ' + (stats.cpu / stats.frames).toFixed(3) + ' ms',
      ].join('\n')
    const d = max(3.65, 2.45 / camera.aspect) * zoom
    camera.position.set(
      p.x + d * sin(yaw) * cos(elevation),
      0.91 + d * sin(elevation),
      p.z + d * cos(yaw) * cos(elevation),
    )
    camera.lookAt(p.x, 0.91, p.z)
    renderer.render(scene, camera)
  }
  return {
    append,
    step,
    draw,
    stats,
    points,
    dispose() {
      scene.remove(helper)
      helper.dispose()
    },
  }
}
let players: ReturnType<typeof prepare>[] = []
function rebuild() {
  players.forEach((p) => p.dispose())
  players = views.map((_, m) => prepare(m))
  $('time').max = String(cues.length - 1)
}
function seek(i: number) {
  index = max(0, min(i, cues.length - 1))
  rebuild()
  for (let k = 0; k <= index; k++) players.forEach((p) => p.step(k))
}
function reset() {
  live = scenarios.value === 'Free movement'
  goal = undefined
  cues = live ? [{ dx: 0, dz: 0, face: 0, kick: -1 }] : tape(scenarios.value)
  seek(0)
  credit = 0
}
function play(on: boolean) {
  playing = on
  $('play').textContent = on ? 'Pause' : 'Play'
}
function advance() {
  if (live && index === cues.length - 1) {
    const p = players[0].points[index]
    let dx = Number(keys.has('d')) - Number(keys.has('a')),
      dz = Number(keys.has('s')) - Number(keys.has('w'))
    if (goal) {
      dx = goal.x - p.x
      dz = goal.z - p.z
      if (hypot(dx, dz) < 0.22) {
        goal = undefined
        dx = dz = 0
      }
    }
    const scale = (keys.has('shift') ? 6 : 3) / max(1, hypot(dx, dz))
    const x = goal ? dx : dx * cos(yaw) + dz * sin(yaw),
      z = goal ? dz : dz * cos(yaw) - dx * sin(yaw)
    cues.push({ dx: x * scale, dz: z * scale, face: x || z ? atan2(x, z) : p.face, kick: -1 })
    if (cues.length > 3600) {
      cues.pop()
      play(false)
      return
    }
    players.forEach((p) => p.append())
    $('time').max = String(cues.length - 1)
  }
  if (++index >= cues.length) {
    reset()
    return
  }
  players.forEach((p) => p.step(index))
}
function draw() {
  const w = main.clientWidth,
    h = main.clientHeight,
    n = solo < 0 ? 3 : 1
  if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
  camera.aspect = w / n / h
  camera.updateProjectionMatrix()
  players.forEach((p, i) => {
    const panel = views[i].panel
    panel.hidden = solo >= 0 && i !== solo
    if (panel.hidden) return
    panel.style.left = solo < 0 ? (i * 100) / 3 + '%' : '0'
    panel.style.width = 100 / n + '%'
    const x = solo < 0 ? Math.floor((i * w) / n) : 0
    renderer.setViewport(x, 0, Math.ceil(w / n), h)
    renderer.setScissor(x, 0, Math.ceil(w / n), h)
    p.draw(index)
  })
  $('time').value = String(index)
  document.querySelector('output')!.value =
    (index / 60).toFixed(2) + ' / ' + (cues.length / 60).toFixed(2) + ' s'
}
document.onfullscreenchange = () => {
  if (!document.fullscreenElement) solo = -1
}
scenarios.onchange = $('mode').onchange = () => {
  reset()
  play(true)
}
$('play').onclick = () => play(!playing)
$('reset').onclick = reset
$('time').oninput = () => {
  play(false)
  seek(+$('time').value)
}
$('prev').onclick = () => {
  play(false)
  seek(index - 1)
}
$('next').onclick = () => {
  play(false)
  advance()
}
$('camera').onchange = () => {
  yaw = ({ Side: PI / 2, Behind: PI, Front: 0, Overhead: 0, Diagonal: 0.93 } as Record<string, number>)[
    $('camera').value
  ]
  elevation = $('camera').value === 'Overhead' ? 1.565 : 0.21
  zoom = 1
}
function free() {
  if (live && index < cues.length - 1) {
    cues.length = index + 1
    seek(index)
  }
  if (!live) {
    scenarios.value = 'Free movement'
    reset()
  }
  play(true)
}
onkeydown = (e) => {
  const k = e.key.toLowerCase()
  if ('wasd'.split('').includes(k) || k === 'shift') {
    free()
    goal = undefined
    keys.add(k)
  }
  if (k === ' ') {
    e.preventDefault()
    play(!playing)
  }
}
onkeyup = (e) => keys.delete(e.key.toLowerCase())
onblur = () => keys.clear()
let drag = 0
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  drag = 0
}
canvas.onpointermove = (e) => {
  if (e.buttons) {
    drag += abs(e.movementX) + abs(e.movementY)
    yaw -= e.movementX * 0.009
    elevation = min(1.565, max(0.04, elevation + e.movementY * 0.006))
  }
}
canvas.onpointerup = (e) => {
  if (drag > 4) return
  const width = canvas.clientWidth / (solo < 0 ? 3 : 1),
    ray = new T.Raycaster()
  ray.setFromCamera(
    new T.Vector2(((e.offsetX % width) / width) * 2 - 1, 1 - (e.offsetY / canvas.clientHeight) * 2),
    camera,
  )
  const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0)), new T.Vector3())
  if (hit) {
    const p = players[solo < 0 ? 2 : solo].points[index]
    if (!live) hit.sub(new T.Vector3(p.x, 0, p.z))
    free()
    goal = hit
  }
}
canvas.onwheel = (e) => {
  zoom = max(0.55, min(3, zoom * Math.exp(e.deltaY * 0.001)))
}
reset()
$('note').textContent =
  'WASD + Shift or click grass / Drag to orbit / Scroll to zoom / Click title to expand'
async function benchmark(method: number, count: number) {
  bench = true
  play(false)
  scenarios.value = 'Zigzag'
  reset()
  const p = prepare(method, count),
    scene = views[method].scene
  const gl = renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info')
  const heap = () =>
    (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize
  const cpu: number[] = [],
    interval: number[] = [],
    submission: number[] = [],
    memory: number[] = []
  renderer.setViewport(0, 0, canvas.width, canvas.height)
  renderer.setScissor(0, 0, canvas.width, canvas.height)
  camera.aspect = canvas.width / canvas.height
  camera.updateProjectionMatrix()
  let prev = 0
  for (let i = 0; i < 180; i++) {
    const t = await new Promise<number>((resolve) => requestAnimationFrame(resolve))
    const start = performance.now(),
      ms = p.step(i, false),
      a = p.points[i]
    camera.position.set(a.x + 4, 6, a.z + 13)
    camera.lookAt(a.x + 3, 0.8, a.z + 2)
    renderer.render(scene, camera)
    if (i >= 30) {
      submission.push(performance.now() - start)
      interval.push(t - prev)
      cpu.push(ms)
      memory.push(heap() ?? 0)
    }
    prev = t
  }
  const summary = (values: number[]) => {
    values.sort((a, b) => a - b)
    return [0.5, 0.95, 0.99, 1].map((f) => +values[Math.ceil(f * values.length) - 1].toFixed(3))
  }
  const result = {
    method,
    count,
    gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
    cpu: summary(cpu),
    interval: summary(interval),
    submission: summary(submission),
    heap: summary(memory),
    triangles: renderer.info.render.triangles,
  }
  p.dispose()
  reset()
  bench = false
  return result
}
let previous = performance.now(),
  bench = false
function loop(now: number) {
  if (!bench) {
    if (playing) {
      credit += min(0.1, (now - previous) / 1000) * 60 * parseFloat($('rate').value)
      while (credit >= 1) {
        credit--
        advance()
      }
    }
    draw()
  }
  previous = now
  requestAnimationFrame(loop)
}
Object.assign(window, {
  trial: {
    benchmark,
    draw,
    advance,
    seek,
    play,
    prepare,
    views,
    renderer,
    reset,
    stats: () => players.map((p) => p.stats),
    setBench: (v: boolean) => (bench = v),
  },
})
requestAnimationFrame(loop)
