import * as THREE from 'three'
import type { Point, MatchEvent } from '../small-match/model.ts'
import { smallPitch } from './pitch.ts'
import { matchPlayers } from '../body/match.ts'
import type { Pose } from './timeline.ts'
import type { Frame } from '../types.ts'
import { broadcast, fixed, type Angle } from './camera.ts'
import { stage, displayRadius } from './stage.ts'
export { mount } from './view.ts'

export async function scene(canvas: HTMLCanvasElement) {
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
