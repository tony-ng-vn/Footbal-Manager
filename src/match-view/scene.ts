import * as THREE from 'three'
import { field, type Point, type MatchEvent } from '../small-match/model.ts'
import { smallPitch, turf } from './ground.ts'
import { matchPlayers } from '../body/match.ts'
import type { Pose } from './timeline.ts'
import type { Frame } from '../types.ts'
import { broadcast, fixed, type Angle } from './camera.ts'
import { stage, displayRadius } from './stage.ts'
export { displayRadius }

const x = field.length / 2, y = field.width / 2

export async function scene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false })
  if (!context) return overheadMap(canvas, turf(smallPitch))
  const cast = await matchPlayers()
  const { renderer, world, ball } = stage(canvas, smallPitch, cast.group)
  let camera: THREE.Camera
  let shot: (tick: number) => THREE.Camera
  let recording: Frame[] | undefined

  const projected = new THREE.Vector3()
  let width = 0, height = 0, density = 1
  let samples = 0, late = 0, scale = 1
  function fit(angle: Angle, frames: Frame[], events: MatchEvent[]) {
    if (!canvas.clientWidth || !canvas.clientHeight) return
    if (recording !== frames) {
      cast.prepare(frames, false, { events, radius: displayRadius })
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
    cast.update(pose, camera, height)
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
  const { turfWidth, turfDepth } = smallPitch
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
