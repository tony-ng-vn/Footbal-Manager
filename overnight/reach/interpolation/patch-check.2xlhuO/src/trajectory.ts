import * as THREE from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { DT, type Ball } from './physics/types.ts'

const displayRadius = 0.32
const yellow = 0xe1ff45

// The twelve vertices of an icosahedron mark the centres of the black panels.
function football() {
  const shape = new THREE.IcosahedronGeometry(displayRadius, 10)
  const base = new THREE.IcosahedronGeometry(1)
  const centers: THREE.Vector3[] = []
  for (let i = 0; i < base.attributes.position.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(base.attributes.position, i)
    if (!centers.some(c => c.equals(v))) centers.push(v)
  }
  base.dispose()
  const points = shape.attributes.position
  const rgb = new THREE.BufferAttribute(new Float32Array(points.count * 3), 3)
  const white = new THREE.Color(0xffffff), black = new THREE.Color(0x101e28)
  const direction = new THREE.Vector3()
  for (let i = 0; i < points.count; i++) {
    direction.fromBufferAttribute(points, i).normalize()
    const c = centers.some(axis => axis.dot(direction) > .951) ? black : white
    rgb.setXYZ(i, c.r, c.g, c.b)
  }
  shape.setAttribute('color', rgb)
  return new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true }))
}

function stroke(color: number, linewidth: number, dashed = false, opacity = 1) {
  return new Line2(new LineGeometry(), new LineMaterial({
    color, linewidth, dashed, dashSize: .65, gapSize: .48,
    transparent: opacity < 1, opacity, depthWrite: opacity === 1,
  }))
}

function ring(inner: number, outer: number, color: number) {
  return new THREE.Mesh(new THREE.RingGeometry(inner, outer, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color }))
}

/** Replay-only visualisation. All positional data comes from the physics samples. */
export class Trajectory {
  readonly group = new THREE.Group()
  private readonly ball = football()
  private readonly locator = ring(.72, .82, yellow)
  private readonly shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({color: 0x031820, opacity: .58, transparent: true, depthWrite: false}),
  )
  private readonly past = stroke(yellow, 3)
  private readonly future = stroke(0xf1ffda, 2.4, true, .9)
  private readonly projection = stroke(0x08272b, 2, true, .57)
  private readonly drop = stroke(0xe8ffc1, 1.4, true, .75)
  private readonly marks = new THREE.Group()
  private readonly marker = ring(.49, .6, 0xffffff)
  private bounces: number[] = []
  private positions: THREE.Vector3[] = []
  private orientations: THREE.Quaternion[] = []

  constructor() {
    this.drop.geometry.setPositions([0, 0, 0, 0, 1, 0])
    this.drop.computeLineDistances()
    this.group.add(this.ball, this.shadow, this.locator, this.past, this.future,
      this.projection, this.drop, this.marks)
    this.group.visible = false
  }

  setPath(frames: Ball[], bounceIndices: number[]) {
    this.marks.clear()
    this.positions = []
    this.orientations = []
    this.bounces = bounceIndices.filter(i => Number.isInteger(i) && i >= 0 && i < frames.length)
    for (const line of [this.past, this.future, this.projection]) {
      line.geometry.dispose()
      line.geometry = new LineGeometry()
    }
    this.group.visible = frames.length > 0
    if (!this.group.visible) return

    const axis = new THREE.Vector3(), rotation = new THREE.Quaternion(), delta = new THREE.Quaternion()
    for (const {position: p, spin} of frames) {
      this.positions.push(new THREE.Vector3(p.x, p.z + displayRadius, p.y))
      this.orientations.push(rotation.clone())
      // Swapping Y and Z reflects the basis, reversing the axial spin vector.
      axis.set(-spin.x, -spin.z, -spin.y)
      const angle = axis.length() * DT
      if (angle) rotation.premultiply(delta.setFromAxisAngle(axis.normalize(), angle)).normalize()
    }
    if (frames.length > 1) {
      this.past.geometry.setFromPoints(this.positions)
      // Store the forecast backwards so its visible range shrinks from the launch end.
      this.future.geometry.setFromPoints([...this.positions].reverse())
      this.future.computeLineDistances()
      this.projection.geometry.setPositions(this.positions.flatMap(p => [p.x, .034, p.z]))
      this.projection.computeLineDistances()
    }
    for (const i of this.bounces) {
      const mark = this.marker.clone()
      mark.position.copy(this.positions[i]).setY(.055)
      this.marks.add(mark)
    }
    this.draw(0, true)
  }

  draw(index: number, showPrediction: boolean) {
    const end = this.positions.length - 1
    if (end < 0) return
    const t = THREE.MathUtils.clamp(index, 0, end)
    const i = Math.floor(t), next = Math.min(end, i + 1)
    const p = this.ball.position.lerpVectors(this.positions[i], this.positions[next], t - i)
    this.ball.quaternion.slerpQuaternions(this.orientations[i], this.orientations[next], t - i)
    const height = p.y - displayRadius
    this.locator.position.set(p.x, .07, p.z)
    this.shadow.position.set(p.x, .02, p.z)
    const spread = .36 + Math.min(height * .03, .25)
    this.shadow.scale.set(spread, 1, spread * .9)
    this.shadow.material.opacity = .25 + .37 / (1 + height)
    this.drop.visible = height > .4
    this.drop.position.copy(this.locator.position)
    this.drop.scale.y = height
    this.drop.material.dashScale = height * 2
    this.past.visible = i > 0
    this.past.geometry.instanceCount = i
    this.future.visible = showPrediction && i < end
    this.future.geometry.instanceCount = end - i
    this.projection.visible = end > 0 && (showPrediction || i > 0)
    this.projection.geometry.instanceCount = showPrediction ? end : i
    for (let k = 0; k < this.bounces.length; k++) {
      this.marks.children[k].visible = showPrediction || this.bounces[k] <= t
    }
  }

  dispose() {
    for (const mesh of [this.ball, this.shadow, this.locator, this.marker, this.past,
      this.future, this.projection, this.drop]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.group.clear()
  }
}
