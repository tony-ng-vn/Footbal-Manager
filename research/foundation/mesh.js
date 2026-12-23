import * as T from 'three'
import { Wardrobe } from '../../src/body/footballer.ts'
import { skyAndRed } from '../../src/body/match.ts'
import { prefix } from '../../src/body/rig.ts'
import { ready } from '../../src/body/detail.ts'
await ready
const read = async (name) => (await fetch('/' + name + '.json')).json()
const clips = await read('mesh'),
  human = await read('human')
const out = document.createElement('canvas')
out.width = 1440
out.height = 624
const ctx = out.getContext('2d')
const renderer = new T.WebGLRenderer({ antialias: true })
renderer.setSize(720, 576)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const camera = new T.PerspectiveCamera(32, 1, 0.025, 65)
const scene = new T.Scene()
scene.background = new T.Color(0xd7e9ee)
scene.fog = new T.Fog(0xd7e9ee, 8, 22)
const sun = new T.DirectionalLight(0xfff7eb, 2.2)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
sun.shadow.normalBias = 0.009
const grass = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({ color: 0x448361 }))
grass.rotation.x = -Math.PI / 2
grass.receiveShadow = true
const lines = new T.GridHelper(40, 80, 0xe6f4eb, 0x73ab8c)
lines.position.y = 0.001
const ball = new T.Mesh(
  new T.IcosahedronGeometry(0.11, 2),
  new T.MeshStandardMaterial({ color: 0xf6f6ed }),
)
ball.castShadow = true
ball.add(
  new T.LineSegments(
    new T.EdgesGeometry(new T.IcosahedronGeometry(0.111, 1)),
    new T.LineBasicMaterial({ color: 0x293738 }),
  ),
)
const wardrobe = new Wardrobe()
const { mesh } = wardrobe.player({
  number: 8,
  kit: 'Navy',
  skin: 3,
  hair: 'Crop',
  colours: skyAndRed[0].outfield,
})
mesh.castShadow = true
mesh.frustumCulled = false
const bones = human.names.map((n) => mesh.skeleton.getBoneByName(prefix + n))
scene.add(sun, sun.target, grass, lines, mesh, ball, new T.HemisphereLight(0xffffff, 0xc5d1bc, 1.65))
globalThis.draw = (time) => {
  const i = Math.min(2, Math.floor(time / 100)),
    row = clips[i],
    third = i === 2
  const t = time / 20 - i * 5 - (third ? 0.8 : 0)
  const w = third ? 480 : 720
  if (renderer.domElement.width !== w) renderer.setSize(w, 576)
  camera.aspect = w / 576
  camera.updateProjectionMatrix()
  ctx.fillStyle = '#112838'
  ctx.fillRect(0, 0, out.width, out.height)
  const items = [
    ['Production', row.production[Math.floor(t * 30 + 1e-5)]],
    ['Ground model', row.trial[Math.floor(t * 30 + 1e-5)]],
  ]
  if (third)
    items.unshift([
      'CMU 11_01   /   no ball track',
      human.frames[Math.round(379 + (t - row.impact) * 120)],
    ])
  for (const [j, [name, f]] of items.entries()) {
    ctx.fillStyle = '#f3f9fa'
    ctx.font = '19px system-ui'
    ctx.fillText(name, j * w + 18, 31)
    if (!f) {
      ctx.fillStyle = '#bed0d8'
      ctx.fillText(j === 0 ? 'Capture ended' : 'Waiting for approach', j * w + 118, 330)
      continue
    }
    bones[0].position.fromArray(f.points[0])
    for (const [k, b] of bones.entries()) b.quaternion.fromArray(f.q[k])
    const [x, , z] = f.points[0]
    ball.visible = !!f.ball
    if (f.ball) ball.position.fromArray(f.ball)
    sun.position.set(x - 3, 6, z + 2)
    sun.target.position.set(x, 0, z)
    camera.position.set(x + 1.5, 1.38, z + 3.9)
    camera.lookAt(x, 0.9, z)
    renderer.render(scene, camera)
    ctx.drawImage(renderer.domElement, j * w, 48)
    ctx.fillStyle = '#112838'
    ctx.fillRect(j * w, 0, 2, 624)
  }
  return out.toDataURL('image/jpeg', 0.93).split(',')[1]
}
