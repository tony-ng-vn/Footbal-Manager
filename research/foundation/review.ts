import * as T from 'three'
import { Wardrobe } from '../../src/body/footballer.ts'
import { skyAndRed } from '../../src/body/match.ts'
import { ready } from '../../src/body/detail.ts'
import type { Player } from '../../src/types.ts'
type Film = { title: string; player: Player; from: number; samples: number[][] }
await ready
const canvas = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({ canvas, antialias: true })
renderer.setScissorTest(true)
const camera = new T.PerspectiveCamera(36, 1, 0.02, 80)
const $ = (id: string) => document.getElementById(id)!
const wardrobe = new Wardrobe()
const scene = new T.Scene()
scene.background = new T.Color(0xc9dedc)
scene.fog = new T.Fog(0xc9dedc, 9, 35)
const sun = new T.DirectionalLight(0xfff7ed, 2.15)
sun.position.set(4, 7, 3)
const pitch = new T.Mesh(new T.PlaneGeometry(180, 180), new T.MeshBasicMaterial({ color: 0x417c53 }))
pitch.rotation.x = -Math.PI / 2
const grid = new T.GridHelper(150, 300, 0xe1ecd2, 0x7da481)
grid.position.y = 0.001
const shadow = new T.Mesh(
  new T.CircleGeometry(0.36, 32),
  new T.MeshBasicMaterial({ transparent: true, opacity: 0.24, color: 0x0d2619 }),
)
shadow.rotation.x = -Math.PI / 2
const ball = new T.Mesh(
  new T.IcosahedronGeometry(0.11, 2),
  new T.MeshStandardMaterial({ color: 0xfff5d5, flatShading: true }),
)
ball.add(
  new T.LineSegments(
    new T.EdgesGeometry(new T.IcosahedronGeometry(0.111, 1)),
    new T.LineBasicMaterial({ color: 0x252b2a }),
  ),
)
scene.add(sun, new T.HemisphereLight(0xffffff, 0xc3d1ba, 1.7), pitch, grid, ball, shadow)
const variants = await Promise.all(
  ['base', 'final'].map(async (mode) => {
    const films: Film[] = await (await fetch('/artifacts/foundation/' + mode + '-film.json')).json()
    return films.map((f) => {
      const p = f.player,
        index = p.team * 3 + p.number
      const { mesh } = wardrobe.player({
        number: p.number,
        kit: 'Navy',
        skin: index % 5,
        hair: index % 2 ? 'Sweep' : 'Crop',
        colours: skyAndRed[p.team].outfield,
      })
      return { ...f, mesh }
    })
  }),
)
let tick = 0,
  rate = 1,
  playing = false,
  last = performance.now()
function draw() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
  camera.aspect = w / 2 / h
  camera.updateProjectionMatrix()
  const k = Math.floor(tick / 180),
    i = Math.floor(tick) % 180
  for (const [v, films] of variants.entries()) {
    const { mesh, player, title, samples, from } = films[k],
      a = samples[i]
    mesh.position.fromArray(a)
    mesh.rotation.y = a[3]
    mesh.skeleton.bones[0].position.fromArray(a, 4)
    mesh.skeleton.bones.forEach((b, n) => b.quaternion.fromArray(a, 7 + 4 * n))
    ball.position.fromArray(a, a.length - 3)
    shadow.position.set(a[0], 0.005, a[2])
    // World-fixed viewing direction, equal translation on both sides.
    const angle = samples[90][3] + 1.17
    camera.position.set(a[0] + 3.9 * Math.sin(angle), 1.38, a[2] + 3.9 * Math.cos(angle))
    camera.lookAt(a[0], 0.88, a[2])
    renderer.setViewport((v * w) / 2, 0, w / 2, h)
    renderer.setScissor((v * w) / 2, 0, w / 2, h)
    scene.add(mesh)
    renderer.render(scene, camera)
    scene.remove(mesh)
    $('who').textContent = '83167 / ' + player.id
    $('name').textContent = title
    $('time').textContent = ((from + i / 3) / 20).toFixed(2) + ' s  /  ' + rate + 'x'
  }
}
function start(speed: number) {
  tick = 0
  rate = speed
  playing = true
  last = performance.now()
  $('pause').textContent = 'Pause'
}
$('normal').onclick = () => start(1)
$('slow').onclick = () => start(0.25)
function loop(now: number) {
  if (playing) {
    tick += Math.max(0, now - last) * rate * 0.06
    if (tick >= 540) {
      tick = 539
      playing = false
      $('pause').textContent = 'Replay'
    }
    draw()
  }
  last = now
  requestAnimationFrame(loop)
}
$('pause').onclick = () => {
  if (tick >= 539) start(rate)
  else {
    playing = !playing
    $('pause').textContent = playing ? 'Pause' : 'Resume'
  }
}
window.onresize = draw
draw()
start(1)
requestAnimationFrame(loop)
