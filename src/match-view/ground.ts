import * as THREE from 'three'
import { turfMaterial } from '../turf-material.ts'
import { paint, type Pitch } from './pitch.ts'
export { smallPitch, fullPitch, type Pitch } from './pitch.ts'

export function ground(field: Pitch) {
  const { turfWidth, turfDepth } = field
  const x = field.length / 2, y = field.width / 2
  const post = field.goalWidth / 2, bar = field.goalHeight
  const surface = new THREE.PlaneGeometry(turfWidth, turfDepth).rotateX(-Math.PI / 2)
  surface.computeTangents()
  const plane = new THREE.Mesh(surface, turfMaterial(paint(field), turfWidth, turfDepth, field.length / field.lanes))
  plane.receiveShadow = true

  const parts: [THREE.Matrix4, THREE.Color][] = []
  function box(u: number, h: number, v: number, w: number, height: number, d: number, color: number) {
    parts.push([new THREE.Matrix4().makeScale(w, height, d).setPosition(u, h, v), new THREE.Color(color)])
  }
  const net: number[] = [], white = 0xf7fffe
  for (const side of [-1, 1]) {
    const line = side * x, back = line + 1.25 * side, roof = line + .85 * side
    box(line, bar + .055, 0, .11, .11, field.goalWidth + .2, white)
    box(back, .035, 0, .065, .07, field.goalWidth, white)
    for (const end of [-1, 1]) {
      const z = end * (post + .05)
      box(line, bar / 2, z, .1, bar, .1, white)
      box((line + back) / 2, .035, z, 1.25, .07, .07, white)
      box((line + roof) / 2, bar, z, .85, .065, .065, white)
      box(line, .49, end * y, .04, .98, .04, white)
      box(line + side * .14, .91, end * y, .28, .17, .05, 0xffcd39)
      for (let i = 0; i <= 10; i++) {
        const t = i / 10
        net.push(line, bar * t, z, back - .4 * side * t, bar * t, z,
          line + 1.25 * side * t, 0, z, line + .85 * side * t, bar, z)
      }
    }
    for (let i = 0; i <= 20; i++) {
      const z = field.goalWidth * i / 20 - post
      net.push(line, bar, z, roof, bar, z, roof, bar, z, back, 0, z)
    }
    for (let i = 0; i <= 10; i++) {
      const u = back - .04 * side * i
      net.push(u, bar * i / 10, -post, u, bar * i / 10, post)
      if (i % 2 === 0) net.push(line + side * .085 * i, bar, -post, line + side * .085 * i, bar, post)
    }
  }
  const frames = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), parts.length)
  parts.forEach(([matrix, color], i) => {
    frames.setMatrixAt(i, matrix)
    frames.setColorAt(i, color)
  })
  frames.castShadow = frames.receiveShadow = true
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
  const nets = new THREE.LineSegments(geometry,
    new THREE.LineBasicMaterial({ color: white, transparent: true, opacity: .45, depthWrite: false }))
  return new THREE.Group().add(plane, frames, nets)
}
