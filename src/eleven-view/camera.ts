import * as THREE from 'three'
import { TICK_HZ, type Frame } from '../types.ts'
import { fixed } from '../match-view/camera.ts'
import type { Pitch } from '../small-match/model.ts'

export type View = 'Broadcast' | 'Wide' | 'Tactical' | 'Touchline' | 'Behind goal'
const { clamp, lerp } = THREE.MathUtils

// Camera information stays on the viewing side. A short symmetric filter on
// the recording is independent of frame rate, pause and direction of travel.
export function cameraTrack(frames: Frame[], pitch: Pitch, aspect: number, angle: View, end: number) {
  const portrait = aspect < .95
  if (angle === 'Wide' || angle === 'Tactical') return fixed(angle, aspect, portrait, pitch)
  const close = angle === 'Touchline', goal = angle === 'Behind goal'
  const camera = new THREE.PerspectiveCamera(32, aspect, .2, 320)
  const span = Math.ceil(TICK_HZ * (close ? .38 : .9))
  const centres = frames.map((frame, i) => {
    let x = 0, y = 0, weight = 0
    for (let j = Math.max(0, i - span); j <= Math.min(frames.length - 1, i + span); j++) {
      const f = frames[j]
      // A reset at the whistle is a cut. Do not sweep across empty turf.
      if (Math.abs(f.ball.x - frame.ball.x) + Math.abs(f.ball.y - frame.ball.y) > 23) continue
      const w = (span + 1 - Math.abs(j - i)) ** 2
      x += f.ball.x * w
      y += f.ball.y * w
      weight += w
    }
    x /= weight
    y /= weight
    if (close || goal) return { x, y, distance: 0 }
    // Nearby outlets pull the composition towards the next available space.
    const neighbours = frame.players.filter(p => Math.abs(p.x - x) < 22 && Math.abs(p.y - y) < 18)
    if (neighbours.length) {
      const mean = (axis: 'x' | 'y') => neighbours.reduce((v,p) => v + p[axis],0) / neighbours.length
      x = lerp(x, mean('x'), .19)
      y = lerp(y, mean('y'), .19)
    }
    const last = frames[Math.max(0, i - 9)], next = frames[Math.min(frames.length - 1, i + 9)]
    const flight = Math.hypot(next.ball.x - last.ball.x, next.ball.y - last.ball.y)
    return { x: clamp(x, -pitch.length/2 + 6, pitch.length/2 - 6),
      y: clamp(y, -pitch.width/2 + 6, pitch.width/2 - 6),
      distance: 49 + clamp(flight * .65, 0, 8) }
  })
  return (time: number) => {
    const i = Math.floor(time), a = centres[i], b = centres[i+1] ?? a, u = time-i
    const x = lerp(a.x,b.x,u), y = lerp(a.y,b.y,u)
    if (goal) {
      camera.position.set(end * (pitch.length / 2 + 7), 4.8, clamp(y * .18, -3.5, 3.5))
      camera.fov = 51
      camera.lookAt(x, .8, y)
    } else {
      const distance = (close ? 12 : lerp(a.distance, b.distance, u)) * Math.max(1, 1.35 / aspect)
      const elevation = close ? .245 : .565
      const horizontal = Math.sqrt(1 - elevation ** 2)
      const pan = clamp(.29 - x / pitch.length * .32, .12, .48)
      camera.position.set(x + Math.sin(pan) * distance * horizontal, .72 + elevation * distance,
        y + Math.cos(pan) * distance * horizontal)
      camera.fov = close ? 29 : 32
      camera.lookAt(x, .72, y)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return camera
  }
}
