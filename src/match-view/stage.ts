import * as THREE from 'three'
import { ground, type Pitch } from './ground.ts'
import { football } from '../body/equipment.ts'
import { layout } from './bowl.ts'
import { lighting } from './lighting.ts'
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
  const { sun, sky, fill, shade } = lighting(layout(pitch))
  const ball = football()
  const field = ground(pitch)
  world.add(field, players, ball, sun, sky, fill)
  // The replay adapter can dress and attach actors after the stage exists.
  world.traverse(shade)
  players.addEventListener('childadded', ({ child }) => child.traverse(shade))
  world.onBeforeRender = grounding(world, players, ball)
  return { renderer, world, ball }
}
