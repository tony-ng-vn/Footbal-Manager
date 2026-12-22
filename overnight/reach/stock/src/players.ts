import * as THREE from 'three'
import { TICK_HZ, type Frame, type Player } from './types.ts'

const skin = [0x6b392a, 0xf4b882, 0xbd7950, 0x874531, 0xefae84]
const hair = [0x261c1a, 0x1c1714, 0x41261c, 0xba8043, 0x20171a]
const ballRadius = 0.29 // Enlarged for visibility at tactical zoom.

function batch(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.count = 0
  return mesh
}

/** Cosmetic motion only. Every pose can be reconstructed from a single frame. */
export class Cast {
  readonly group = new THREE.Group()
  private readonly solid = new THREE.MeshLambertMaterial({ flatShading: true })
  private readonly round = batch(new THREE.SphereGeometry(.5, 10, 7), this.solid, 22 * 12 + 1)
  private readonly tapered = batch(new THREE.CylinderGeometry(.55, .45, 1, 10), this.solid, 22 * 12)
  private readonly shadow = batch(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x031923, transparent: true, opacity: .35, depthWrite: false }), 23)
  private readonly locator = new THREE.Mesh(new THREE.RingGeometry(.72, .81, 44).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false }))
  private readonly batches = [this.round, this.tapered, this.shadow]
  private readonly root = new THREE.Matrix4()
  private readonly pose = new THREE.Matrix4()
  private readonly size = new THREE.Vector3()
  private readonly color = new THREE.Color()

  private readonly playersOnly: boolean

  constructor({ playersOnly = false } = {}) {
    this.playersOnly = playersOnly
    this.group.add(this.round, this.tapered)
    if (playersOnly) {
      // Match Lab supplies the ball and directional shadows separately.
      this.round.castShadow = this.tapered.castShadow = true
    } else this.group.add(this.shadow, this.locator)
  }

  /** Local +X is forward. Batch torso, limb and head shapes across both squads. */
  private part(mesh: THREE.InstancedMesh, color: number, x: number, y: number, z: number,
               depth: number, height: number, width: number, angle = 0) {
    this.pose.makeRotationZ(angle).scale(this.size.set(depth, height, width))
      .setPosition(x, y, z).premultiply(this.root)
    mesh.setColorAt(mesh.count, this.color.setHex(color))
    mesh.setMatrixAt(mesh.count++, this.pose)
  }

  private player(p: Player, time: number, detailed: boolean) {
    this.pose.makeRotationY(.62).scale(this.size.set(.94, 1, .43))
      .setPosition(p.x + .41, .04, p.y - .29)
    this.shadow.setMatrixAt(this.shadow.count++, this.pose)
    if (detailed) return
    const index = p.number + p.team * 3
    const tone = skin[index % skin.length]!
    const shirt = p.keeper ? (p.team ? 0xff5046 : 0x46ffcf) : (p.team ? 0x1549f5 : 0xffce11)
    const shorts = p.keeper ? 0x192536 : (p.team ? 0xf9fcff : 0x101e3a)
    const trim = p.team ? 0xffffff : 0x152343
    const phase = time * Math.PI * (p.keeper ? 1 : 1.5) + index * 1.71
    const gait = p.speed === undefined ? 1 : Math.min(1, p.speed / 3)
    const stride = Math.sin(phase) * (p.keeper ? .42 : 1) * gait
    const hip = .95 + .035 * Math.cos(phase * 2) * gait
    this.root.makeRotationY(-p.facing).setPosition(p.x, 0, p.y)
    this.part(this.tapered, shirt, .04, hip + .35, 0, .56, .66, .72, -.11)
    this.part(this.tapered, trim, .08, hip + .68, 0, .39, .08, .44)
    this.part(this.round, tone, .13, hip + .92, 0, .51, .57, .49)
    this.part(this.round, hair[(index * 3) % hair.length]!, .08, hip + 1.06, 0,
      .56, index % 3 ? .32 : .42, .55)
    for (const side of [-1, 1]) {
      const z = side * .18
      const swing = stride * side
      const thigh = .41 * swing + .13
      const kneeX = .42 * Math.sin(thigh)
      const kneeY = hip - .42 * Math.cos(thigh)
      const shin = thigh - .26 - .38 * gait * Math.max(0, -side * Math.cos(phase))
      const ankleX = kneeX + .41 * Math.sin(shin)
      const ankleY = kneeY - .41 * Math.cos(shin)
      this.part(this.tapered, shorts, kneeX * .33, hip + (kneeY - hip) * .33, z, .33, .37, .34, thigh)
      this.part(this.round, tone, kneeX, kneeY, z, .23, .32, .24, thigh)
      this.part(this.tapered, shirt, (kneeX + ankleX) / 2, (kneeY + ankleY) / 2, z, .21, .39, .21, shin)
      this.part(this.round, 0x17212c, ankleX + .07, ankleY - .015, z, .39, .18, .22, shin * .5)

      const arm = -.48 * swing - .2
      const elbowX = .07 + .33 * Math.sin(arm)
      const elbowY = hip + .53 - .33 * Math.cos(arm)
      this.part(this.tapered, shirt, (.07 + elbowX) / 2, (hip + .53 + elbowY) / 2,
        side * .42, .29, .37, .26, arm)
      this.part(this.round, tone, elbowX + .12 * Math.sin(arm + .8),
        elbowY - .12 * Math.cos(arm + .8), side * .44, .19, .43, .18, arm + .8)
    }
  }

  update({ players, ball, tick }: Frame, detailed = false) {
    if (players.length > 22) throw new RangeError('Cast supports up to 22 players')
    for (const mesh of this.batches) mesh.count = 0
    for (const p of players) this.player(p, tick / TICK_HZ, detailed)
    if (!this.playersOnly) {
      this.root.identity()
      const diameter = ballRadius * 2
      this.part(this.round, 0xffffff, ball.x, ball.z + ballRadius, ball.y, diameter, diameter, diameter)
      this.locator.position.set(ball.x, .05, ball.y)
      this.pose.makeScale(.33, 1, .29).setPosition(ball.x + .24 * ball.z, .04, ball.y - .17 * ball.z)
      this.shadow.setMatrixAt(this.shadow.count++, this.pose)
    }
    for (const mesh of this.batches) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  dispose() {
    for (const mesh of this.batches) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.solid.dispose()
    this.shadow.material.dispose()
    this.locator.geometry.dispose()
    this.locator.material.dispose()
    this.group.clear()
  }
}
