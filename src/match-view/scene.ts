import * as THREE from 'three'
import { field, type Point } from '../small-match/model.ts'
import { ground, turf, turfDepth, turfWidth } from './ground.ts'
import { Cast } from '../players.ts'
import type { Pose } from './timeline.ts'

const x = field.length / 2, y = field.width / 2
// Display only. The engine supplies clearance underneath the ball.
const displayRadius = .19

export function scene(canvas: HTMLCanvasElement) {
  const map = turf()
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return overheadMap(canvas, map)
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true })
  renderer.setClearColor(0x0c1921)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 1, 200)
  const sun = new THREE.DirectionalLight(0xfff5de, 2.1)
  sun.position.set(-20, 32, 14)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 75 })
  sun.shadow.bias = -.0004
  sun.shadow.normalBias = .022
  const cast = new Cast()
  world.add(ground(map), cast.group, sun, new THREE.HemisphereLight(0xf8fcff, 0xb6d7e7, 1.65))

  const projected = new THREE.Vector3()
  let width = 0, height = 0
  function fit(overhead: boolean) {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2_200_000 / (width * height))))
    renderer.setSize(width, height, false)
    const aspect = camera.aspect = width / height
    const portrait = aspect < .94
    // Turn the long axis up the screen on a phone. Home still attacks +x.
    const ratio = (x + 2) / (y + 1)
    const slope = (portrait ? 1 / ratio : ratio) / aspect
    const sine = overhead ? 1 : THREE.MathUtils.clamp(slope, .54, .87)
    const depth = 105 * Math.sqrt(1 - sine * sine)
    camera.position.set(portrait ? -depth : 0, 105 * sine, portrait ? 0 : depth)
    camera.up.set(portrait ? 1 : 0, 0, portrait ? 0 : -1)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()

    // Bound the run-off, heads on the far line and backs of both nets in camera space.
    let tangent = 0
    function include(u: number, v: number, h: number) {
      const p = projected.set(u, h, v).applyMatrix4(camera.matrixWorldInverse)
      tangent = Math.max(tangent, Math.max(Math.abs(p.x) / aspect, Math.abs(p.y)) / -p.z)
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      for (const h of [0, 2.15]) {
        include(a * (x + 1), b * (y + 1), h)
        include(a * (x + 1.75), b * (field.goalWidth / 2), h)
      }
    }
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tangent * 1.025))
    camera.updateProjectionMatrix()
  }

  function draw(pose: Pose) {
    cast.update(pose)
    renderer.render(world, camera)
  }

  function project(p: Point, h = 0) {
    projected.set(p.x, h, p.y).project(camera)
    return { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2 }
  }
  return { fit, draw, project, flat: false }
}

// WebGL can be blocked on managed devices. Still expose the same match, player
// selection and event controls using the same pitch texture and coordinates.
function overheadMap(canvas: HTMLCanvasElement, map: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not draw the pitch.')
  const c = ctx
  let scale = 1, portrait = false, width = 0, height = 0
  function fit() {
    width = canvas.width = canvas.clientWidth
    height = canvas.height = canvas.clientHeight
    portrait = width < .94 * height
    scale = Math.min((portrait ? height : width) / (field.length + 4), (portrait ? width : height) / (field.width + 2))
  }
  function project(p: Point) {
    return { x: width / 2 + (portrait ? p.y : p.x) * scale, y: height / 2 + (portrait ? -p.x : p.y) * scale }
  }
  function draw(pose: Pose) {
    c.save()
    c.translate(width / 2, height / 2)
    if (portrait) c.rotate(-Math.PI / 2)
    c.scale(scale, scale)
    c.drawImage(map, -turfWidth / 2, -turfDepth / 2, turfWidth, turfDepth)
    c.strokeStyle = 'white'
    c.lineWidth = .1
    for (const side of [-1, 1]) c.strokeRect(side * x, -field.goalWidth / 2, side * 1.25, field.goalWidth)
    for (const p of pose.players) {
      c.fillStyle = p.team ? '#2459ff' : '#ffc21c'
      c.beginPath()
      c.arc(p.x, p.y, .39, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    c.fillStyle = 'white'
    c.beginPath()
    c.arc(pose.ball.x, pose.ball.y, displayRadius, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  return { fit, draw, project, flat: true }
}
