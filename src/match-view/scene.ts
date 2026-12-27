import * as THREE from 'three'
import type { Point, MatchEvent } from '../small-match/model.ts'
import { smallPitch } from './pitch.ts'
import { matchPlayers } from '../body/match.ts'
import type { Pose } from './timeline.ts'
import type { Frame } from '../types.ts'
import { broadcast, fixed, type Angle } from './camera.ts'
import { stage, displayRadius } from './stage.ts'
import type { Viewport } from './view.ts'
export { mount } from './view.ts'

export async function scene(canvas: HTMLCanvasElement) {
  const cast = await matchPlayers()
  const { renderer, world, ball } = stage(canvas, smallPitch, cast.group)
  // Three resets the background on context restoration, before the view refits.
  const clearColor = renderer.getClearColor(new THREE.Color())
  canvas.addEventListener('webglcontextrestored', () => renderer.setClearColor(clearColor))

  let camera: THREE.Camera
  let shot: (tick: number) => THREE.Camera
  let recording: Frame[] | undefined
  const tracks: { aspect: number, portrait: boolean, at: ReturnType<typeof broadcast> }[] = []

  const projected = new THREE.Vector3()
  let width = 0, height = 0, density = 1
  let samples = 0, late = 0, scale = 1
  function fit(viewport: Viewport, angle: Angle, frames: Frame[], events: MatchEvent[]) {
    if (recording !== frames) {
      cast.prepare(frames, false, { events, radius: displayRadius })
      recording = frames
      tracks.length = 0
    }
    const { portrait, pixelRatio } = viewport
    const ratio = Math.min(pixelRatio, 2, Math.sqrt(2_200_000 / (viewport.width * viewport.height)))
    if (width !== viewport.width || height !== viewport.height || density !== ratio) {
      width = viewport.width
      height = viewport.height
      density = ratio
      renderer.setDrawingBufferSize(width, height, density)
      samples = late = 0
      scale = 1
    }
    const aspect = width / height
    if (angle !== 'Broadcast') {
      shot = fixed(angle, aspect, portrait)
      return
    }
    // Keep room for both inspector layouts. Each track owns its camera and
    // draw samples it at the current replay time, including after a seek.
    let track = tracks.find(t => t.aspect === aspect && t.portrait === portrait)
    if (!track) {
      track = { aspect, portrait, at: broadcast(frames, aspect, portrait) }
      if (tracks.length === 2) tracks.shift()
      tracks.push(track)
    }
    shot = track.at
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
