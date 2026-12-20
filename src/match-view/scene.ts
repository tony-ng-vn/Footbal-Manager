import * as THREE from 'three'
import { field, type Point } from '../small-match/model.ts'
import { ground, turf, turfDepth, turfWidth } from './ground.ts'
import { Cast } from '../players.ts'
import { matchPlayers } from '../body/match.ts'
import type { Pose } from './timeline.ts'
import type { Frame } from '../types.ts'
import { broadcast, fixed, type Angle } from './camera.ts'

const x = field.length / 2, y = field.width / 2
// Display only. The engine supplies clearance underneath the ball.
export const displayRadius = .145

// Subtle dark panels keep the white ball legible over the halfway line.
// Recorded clearances and player contacts are independent of the display size.
function football() {
  const geometry = new THREE.IcosahedronGeometry(displayRadius, 5)
  const normals = geometry.getAttribute('normal')
  const corners = new THREE.IcosahedronGeometry()
  const vertices = corners.getAttribute('position')
  const patches: THREE.Vector3[] = []
  for (let i = 0; i < vertices.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(vertices, i)
    if (!patches.some(q => q.equals(p))) patches.push(p)
  }
  corners.dispose()
  const colors = [], n = new THREE.Vector3()
  for (let i = 0; i < normals.count; i++) {
    n.fromBufferAttribute(normals, i)
    const dark = patches.some(p => p.dot(n) > .955)
    if (dark) colors.push(.01, .04, .1)
    else colors.push(1, 1, 1)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const ball = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }))
  ball.castShadow = true
  return ball
}

export async function scene(canvas: HTMLCanvasElement) {
  const map = turf()
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return overheadMap(canvas, map)
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true })
  renderer.setClearColor(0x0c1921)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const world = new THREE.Scene()
  let camera: THREE.Camera
  let shot: (tick: number) => THREE.Camera
  const sun = new THREE.DirectionalLight(0xfff5de, 2.1)
  sun.position.set(-19, 32, -13)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 75 })
  sun.shadow.bias = -.0004
  sun.shadow.normalBias = .022
  // Preserve the match and the independent display ball if the optional
  // motion resource fails. The 2D fallback needs no character assets.
  const cast = await matchPlayers().catch(error => {
    console.warn('Player motion unavailable', error)
    return new Cast({ playersOnly: true })
  })
  const ball = football()
  world.add(ground(map), cast.group, ball, sun, new THREE.HemisphereLight(0xf8fcff, 0xb6d7e7, 1.65))

  const projected = new THREE.Vector3()
  let width = 0, height = 0, density = 1
  let samples = 0, late = 0, scale = 1
  let recording: Frame[] | undefined
  function fit(angle: Angle, frames: Frame[]) {
    if (!canvas.clientWidth || !canvas.clientHeight) return
    if (recording !== frames) {
      if ('prepare' in cast) cast.prepare(frames, false)
      recording = frames
    }
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
      width = canvas.clientWidth
      height = canvas.clientHeight
      density = Math.min(devicePixelRatio, 2, Math.sqrt(2_200_000 / (width * height)))
      renderer.setPixelRatio(density)
      renderer.setSize(width, height, false)
      samples = late = 0
      scale = 1
    }
    const aspect = width / height
    // Opening the inspector changes the canvas, but should never swap the ends.
    const portrait = innerWidth < .94 * innerHeight
    shot = angle === 'Broadcast' ? broadcast(frames, aspect, portrait) : fixed(angle, aspect, portrait)
  }

  function draw(pose: Pose, elapsed: number, paused: boolean) {
    // Scale just the 3D buffer on sustained slow playback. Text, overlays,
    // the simulation clock and paused inspection retain their full precision.
    if (!paused && scale === 1 && elapsed > 0 && elapsed < 150) {
      if (elapsed > 25) late++
      if (++samples === 24) {
        if (late >= 16 && width * height * density ** 2 > 500_000) scale = .76
        samples = late = 0
      }
    }
    const ratio = paused ? density : density * scale
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    camera = shot(pose.tick)
    cast.update(pose)
    ball.position.set(pose.ball.x, pose.ball.z + displayRadius, pose.ball.y)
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
    portrait = innerWidth < .94 * innerHeight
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
