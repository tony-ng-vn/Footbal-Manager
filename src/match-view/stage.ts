import * as THREE from 'three'
import { ground, type Pitch } from './ground.ts'
import { football } from '../body/equipment.ts'
import { grounding } from './grounding.ts'

// The ball, its shadow and the contact adapter share the physical radius.
export { RADIUS as displayRadius } from '../physics/types.ts'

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
  world.onBeforeRender = grounding(world, players, ball)
  return { renderer, world, ball }
}
