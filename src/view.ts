import * as THREE from 'three'
import type { matchPlayers } from './body/match.ts'
import { fullPitch } from './match-view/ground.ts'
import { stage, displayRadius } from './match-view/stage.ts'
import { TICK_HZ, type Frame } from './types.ts'

export type ViewAngle = 'Broadcast' | 'Wide' | 'Overhead'

// Follow the ball in a cyclic, prerecorded motion preview. A symmetric window
// crosses the loop boundary and produces identical framing on backward seeks.
function follow(frames: Frame[]) {
  const size = frames.length
  const radius = Math.round(.6 * TICK_HZ)
  const centres = frames.map((_, i) => {
    const target = new THREE.Vector3()
    let weight = 0
    for (let offset = -radius; offset <= radius; offset++) {
      const ball = frames[(i + size + offset) % size].ball
      const w = radius + 1 - Math.abs(offset)
      target.x += w * ball.x
      target.z += w * ball.y
      weight += w
    }
    return target.multiplyScalar(1 / weight)
  })
  const look = new THREE.Vector3()
  return (tick: number) => {
    const n = Math.floor(tick)
    return look.lerpVectors(centres[n % size], centres[(n + 1) % size], tick - n)
  }
}

export function createView(canvas: HTMLCanvasElement, cast: Awaited<ReturnType<typeof matchPlayers>>) {
  const { renderer, world, ball } = stage(canvas, fullPitch, cast.group)
  const viewport = new THREE.Vector2()
  const wide = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400)
  const broadcast = new THREE.PerspectiveCamera(32, 1, .5, 240)
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(.62, .69, 44).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({color: 0xc8fa64})
  )
  world.add(marker)
  let camera: THREE.Camera = wide
  let centre: ReturnType<typeof follow> | undefined
  let frameWidth = 0, frameHeight = 0

  function prepare(frames: Frame[], loop: boolean) {
    cast.prepare(frames, loop)
    centre = loop ? follow(frames) : undefined
  }

  function fit(viewWidth: number, angle: ViewAngle) {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!height || !width) return
    const ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(2_200_000 / (width * height)))
    renderer.getSize(viewport)
    if (viewport.x !== width || viewport.y !== height || renderer.getPixelRatio() !== ratio) {
      renderer.setDrawingBufferSize(width, height, ratio)
    }

    // The angle or extent of the drill can change at the same canvas size.
    const aspect = width / height
    const portrait = aspect < .9
    if (angle === 'Broadcast' && centre) {
      camera = broadcast
      broadcast.aspect = aspect
      broadcast.fov = portrait ? 51 : 32
      broadcast.updateProjectionMatrix()
      return
    }
    camera = wide
    const rise = angle === 'Overhead' ? Math.PI / 2 : Math.PI * .27
    const depth = 120 * Math.cos(rise)
    wide.position.set(portrait ? depth : 0, 120 * Math.sin(rise), portrait ? 0 : depth)
    wide.up.set(portrait ? -1 : 0, 0, portrait ? 0 : -1)
    wide.lookAt(0, 0, 0)
    const x = viewWidth * (portrait ? .66 : 1)
    const y = viewWidth * (portrait ? 1 : .66) * Math.sin(rise)
    wide.right = Math.max(x, y * aspect) / 2
    wide.left = -wide.right
    wide.top = wide.right / aspect
    wide.bottom = -wide.top
    wide.updateProjectionMatrix()
    wide.updateMatrixWorld()
  }

  function draw(frame: Frame, track?: string, fullDetail = false) {
    if (camera === broadcast && centre) {
      const target = centre(frame.tick)
      const x = target.x, z = target.z * .79
      broadcast.position.set(x * .70 - 10, 21.5, z + 40)
      broadcast.lookAt(x, .8, z)
      broadcast.updateMatrixWorld()
    }
    // A resize can precede ResizeObserver. Read once before the controls and shirt labels move.
    frameWidth = canvas.clientWidth
    frameHeight = canvas.clientHeight
    cast.update(frame, camera, frameHeight, fullDetail)
    ball.position.set(frame.ball.x, frame.ball.z + displayRadius, frame.ball.y)
    const selected = frame.players.find(p => p.id === track)
    marker.visible = !!selected
    if (selected) marker.position.set(selected.x, .018, selected.y)
    renderer.render(world, camera)
  }

  function project(x: number, y: number) {
    const p = new THREE.Vector3(x, 2.35, y).project(camera)
    return { left: (p.x + 1) * frameWidth / 2, top: (1 - p.y) * frameHeight / 2 }
  }

  return { renderer, fit, draw, project, prepare }
}
