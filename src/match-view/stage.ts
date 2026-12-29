import * as THREE from 'three'
import { stadium } from './stadium.ts'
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
  const bowl = layout(pitch)
  const { sun, sky, fill, shade, dome, sunAt } = lighting(bowl)
  // Three r187 samples only depth for PCF. Keep its depth comparison and
  // filtering, but give the unused WebGL color attachment one byte per texel.
  if (renderer.shadowMap.type === THREE.PCFShadowMap && !renderer.capabilities.reversedDepthBuffer) {
    const { x, y } = sun.shadow.mapSize
    const depthTexture = new THREE.DepthTexture(x, y, THREE.UnsignedIntType)
    depthTexture.compareFunction = THREE.LessEqualCompare
    depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter
    sun.shadow.map = new THREE.WebGLRenderTarget(x, y, { format: THREE.RedFormat, depthTexture })
  }
  const { stands, sightline } = stadium(bowl)
  const ball = football()
  const field = ground(pitch)
  world.add(field, players, ball, sun, sky, fill, stands, dome)
  // The replay adapter can dress and attach actors after the stage exists.
  world.traverse(shade)
  players.addEventListener('childadded', ({ child }) => child.traverse(shade))
  const contact = grounding(world, players, ball, sunAt)
  renderer.localClippingEnabled = true
  world.onBeforeRender = (renderer,scene,camera) => {
    contact(renderer,scene,camera)
    sightline(camera)
  }
  return { renderer, world, ball, sun }
}
