import * as THREE from 'three'
import { ground, type Pitch } from './ground.ts'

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
  ball.castShadow = ball.receiveShadow = true
  return ball
}

// The replay and the full-size preview share the same metre-scale environment.
// Only the player rendering group belongs here. Playback stays with its viewer.
export function stage(canvas: HTMLCanvasElement, pitch: Pitch, players: THREE.Group) {
  const context = canvas.getContext('webgl2', { antialias:true, alpha:false })!
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true })
  renderer.setClearColor(0x0c1921)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const world = new THREE.Scene()
  const sun = new THREE.DirectionalLight(0xfff5de, 2.1)
  const scale = Math.max(1, Math.hypot(pitch.length, pitch.width) / 39)
  const reach = 22 * scale
  sun.position.set(-19, 32, -13).multiplyScalar(scale)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: 75 * scale })
  sun.shadow.bias = -.0004
  sun.shadow.normalBias = .022
  const ball = football()
  world.add(ground(pitch), players, ball, sun, new THREE.HemisphereLight(0xf8fcff, 0xb6d7e7, 1.65))
  return { renderer, world, ball }
}
