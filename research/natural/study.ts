import * as T from 'three'
import { stage } from '../../src/match-view/stage.ts'
import { fullPitch } from '../../src/match-view/ground.ts'
import { Wardrobe, type Look } from '../../src/body/footballer.ts'
import { ready } from '../../src/body/detail.ts'
import { loadMoves } from './moves.ts'
import { player } from './scenes.ts'

const canvas = document.querySelector('canvas')!
const group = new T.Group()
await ready
const { renderer, world, ball } = stage(canvas, fullPitch, group)
const wardrobe = new Wardrobe()
const moves = await loadMoves()
const camera = new T.PerspectiveCamera(30, 1, .05, 400)
const looks: Look[] = [
  { kit: 'Navy', skin: 1, hair: 'Sweep', number: 8, colours: { shirt: '#75c7f2', shorts: '#ffffff', socks: '#83cff4', print: '#0b244a' } },
  { kit: 'Navy', skin: 3, hair: 'Crop', number: 4, colours: { shirt: '#dc1731', shorts: '#c31831', socks: '#d4132d', print: '#ffffff' } },
]
const pool: ReturnType<Wardrobe['player']>[] = []
export function actor(i: number, look = looks[0]) {
  pool[i] ??= wardrobe.player(look, 'close')
  if (pool[i].mesh.parent !== group) group.add(pool[i].mesh)
  return pool[i]
}
export function put(a: ReturnType<typeof actor>, frame: number, root = true) {
  const at = frame * moves.width, d = moves.data
  a.joints.Hips.position.set(root ? d[at] : 0, d[at + 1], root ? d[at + 2] : 0)
  moves.joints.forEach((k, j) => a.joints[k].quaternion.fromArray(d, at + 3 + 4 * j))
}
function size(w: number, h: number) {
  renderer.setPixelRatio(1)
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
function shoot(quality = .92) {
  renderer.render(world, camera)
  return canvas.toDataURL('image/jpeg', quality)
}
// Several moments of one recording next to each other, travelling to the right.
function strip(name: string, n = 10, from = 0, to = 1) {
  const clip = moves.clips.find(c => c.name.startsWith(name))!
  group.clear()
  ball.visible = false
  for (let i = 0; i < n; i++) {
    const a = actor(i)
    const f = clip.start + Math.round((from + (to - from) * i / (n - 1)) * (clip.count - 1))
    put(a, f, false)
    a.mesh.position.set((i - (n - 1) / 2) * 1.15, 0, 0)
    a.mesh.rotation.set(0, 0, 0)
    a.mesh.frustumCulled = false
  }
  camera.position.set(0, 1.4, 13)
  camera.lookAt(0, .95, 0)
  size(1800, 330)
  camera.fov = 9.5
  camera.updateProjectionMatrix()
  return shoot()
}
const film = await player(moves, group)
// Pan with one player from a fixed spot. Without a span the camera travels along.
async function scene(name: string, run: 'old' | 'new', body: 'old' | 'new', id: string, view: { from: number, away: number, up: number, fov: number, w: number, h: number, span?: [number, number] }) {
  const s = await film.get(`${name}-${run}`)
  const cast = film.casts[body]
  ball.visible = true
  const n = s.frames[0].players.findIndex((p: any) => p.id === id)
  const path = s.frames.map((f: any) => f.players[n])
  const slow = path.map((_: any, i: number) => {
    let x = 0, y = 0, w = 0
    for (let j = -16; j <= 16; j++) {
      const p = path[Math.max(0, Math.min(path.length - 1, i + j))], g = Math.exp(-.5 * (j / 7) ** 2)
      x += g * p.x; y += g * p.y; w += g
    }
    return { x: x / w, y: y / w }
  })
  const [first, last] = view.span ?? [0, 0], middle = { x: 0, y: 0 }
  for (let i = Math.round(first * 20); i <= Math.round(last * 20); i++) {
    const p = path[Math.min(path.length - 1, i)], share = 1 / (Math.round(last * 20) - Math.round(first * 20) + 1)
    middle.x += p.x * share; middle.y += p.y * share
  }
  size(view.w, view.h)
  camera.fov = view.fov
  camera.updateProjectionMatrix()
  return {
    scene: s, path,
    draw(time: number, quality = .92) {
      const u = Math.min(path.length - 1.001, time * 20), i = Math.floor(u), t = u - i
      const x = slow[i].x + t * (slow[i + 1].x - slow[i].x), y = slow[i].y + t * (slow[i + 1].y - slow[i].y)
      const stand = view.span ? middle : { x, y }
      camera.position.set(stand.x + view.away * Math.cos(view.from), view.up, stand.y + view.away * Math.sin(view.from))
      camera.lookAt(x, .8, y)
      camera.updateMatrixWorld()
      film.show(cast, body, s, time, camera, view.h, ball)
      return shoot(quality)
    },
  }
}
Object.assign(window, { study: { moves, strip, shoot, size, camera, T, world, group, ball, actor, put, renderer, scene, film }, readyStudy: true })
