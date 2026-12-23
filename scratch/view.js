import * as T from 'three'
import { Wardrobe } from './actor/footballer.ts'
import { trial } from './stride.ts'
const skyAndRed = [
  { outfield: { shirt: '#75c7f2', shorts: '#ffffff', socks: '#83cff4', print: '#0b244a' } },
]
import { prefix } from './actor/rig.ts'
import { ready } from './actor/detail.ts'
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

const binary = async (file) => (await fetch('/' + file)).arrayBuffer()
const module = await binary('stride.wasm'),
  actions = await binary('actions.bin')
for (const [i, row] of clips.entries()) {
  const run = await trial(module, actions, human.frames, i)
  row.blood = run.frames
  console.log('Blood contacts', i, JSON.stringify(run.events))
}
renderer.setSize(480, 576)
camera.aspect = 480 / 576
camera.updateProjectionMatrix()
const titles = ['Accelerate, brake and turn', 'Receive and carry', 'Strike and recover']
globalThis.draw = (time) => {
  const frame = Math.round(time * 1.5),
    i = Math.floor(frame / 150),
    row = clips[i]
  ctx.fillStyle = '#112838'
  ctx.fillRect(0, 0, 1440, 624)
  for (const [j, key] of ['production', 'trial', 'blood'].entries()) {
    const f = row[key][frame % 150]
    ctx.fillStyle = j === 2 ? '#8bf1ce' : '#f3f9fa'
    ctx.font = 'bold 18px system-ui'
    ctx.fillText(['01   Production', '02   Grounded', '03   Blood / Wasm'][j], j * 480 + 18, 31)
    ctx.font = '14px system-ui'
    ctx.fillStyle = '#c4d6e2'
    ctx.fillText(
      [titles[i], ((frame % 150) / 30).toFixed(2) + ' s', 'New prototype'][j],
      j * 480 + 265,
      30,
    )
    bones[0].position.fromArray(f.points[0])
    bones.forEach((b, k) => b.quaternion.fromArray(f.q[k]))
    const [x, , z] = f.points[0]
    ball.position.fromArray(f.ball)
    sun.position.set(x - 3, 6, z + 2)
    sun.target.position.set(x, 0, z)
    camera.position.set(x + 1.5, 1.38, z + 3.9)
    camera.lookAt(x, 0.9, z)
    renderer.render(scene, camera)
    ctx.drawImage(renderer.domElement, j * 480, 48)
    ctx.fillStyle = '#112838'
    ctx.fillRect(j * 480, 0, 2, 624)
  }
  return out.toDataURL('image/jpeg', 0.93).split(',')[1]
}
