import * as THREE from 'three'
import { TICK_HZ, type Frame } from '../types.ts'
import { fixed } from '../match-view/camera.ts'
import type { Pitch } from '../small-match/model.ts'

export type View = 'Broadcast' | 'Wide' | 'Tactical' | 'Touchline' | 'Behind goal'
const { clamp, lerp } = THREE.MathUtils

// Frame the pitch inside the free part of the screen. Let the same scene
// continue behind the controls, with room for a selection ring on the line.
export function inspectionCamera(pitch: Pitch, width: number, height: number,
  area: Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>) {
  const inset = 16
  const w = Math.max(1, area.width - 2 * inset), h = Math.max(1, area.height - 2 * inset)
  const camera = fixed('Wide', w / h, w / h < .95, pitch)()
  camera.setViewOffset(w, h, -area.x - inset, -area.y - inset, width, height)
  return camera
}

// Camera information stays on the viewing side. A short symmetric filter on
// the recording is independent of frame rate, pause and direction of travel.
export function cameraTrack(frames: Frame[], pitch: Pitch, aspect: number, angle: View, end: number,
  cuts: ReadonlySet<number> = new Set(), height = Infinity) {
  const portrait = aspect < .95
  if (angle === 'Wide') return fixed(angle, aspect, portrait, pitch)
  if (angle === 'Tactical') {
    // Keep the whole pitch between the score and playback controls even
    // as the footer fades. Limit the gutter on short screens.
    const margin = Math.min(.18, 84 / height)
    const room = 1 - 2 * margin
    const camera = fixed(angle, aspect / room, portrait, pitch)()
    camera.setViewOffset(1, room, 0, -margin, 1, 1)
    return () => camera
  }
  const close = angle === 'Touchline', goal = angle === 'Behind goal'
  const camera = new THREE.PerspectiveCamera(32, aspect, .2, 320)
  const span = Math.ceil(TICK_HZ * (close ? .38 : .9))
  // Use the ball timeline's exact cuts for framing, zoom and interpolation.
  // A short placement can be a cut too, while a long flight is continuous.
  let first = 0, last = -1
  const centres = frames.map((frame, i) => {
    if (i > last) {
      first = last = i
      while (last + 1 < frames.length && !cuts.has(last + 1)) last++
    }
    let x = 0, y = 0, weight = 0
    for (let j = Math.max(first, i - span); j <= Math.min(last, i + span); j++) {
      const f = frames[j]
      const w = (span + 1 - Math.abs(j - i)) ** 2
      x += f.ball.x * w
      y += f.ball.y * w
      weight += w
    }
    x /= weight
    y /= weight
    if (close || goal) return { x, y, distance: 0 }
    // Nearby outlets pull the composition towards the next available space.
    // Fade out at the edge of the view (metres), including the last runner.
    let dx = 0, dy = 0, influence = 0
    for (const p of frame.players) {
      const w = Math.max(0, 1 - ((p.x - x) / 22) ** 2 - ((p.y - y) / 18) ** 2) ** 2
      dx += (p.x - x) * w
      dy += (p.y - y) * w
      influence += w
    }
    x += .19 * dx / Math.max(1, influence)
    y += .19 * dy / Math.max(1, influence)
    const prior = frames[Math.max(first, i - 9)], next = frames[Math.min(last, i + 9)]
    const flight = Math.hypot(next.ball.x - prior.ball.x, next.ball.y - prior.ball.y)
    // In the final third keep the goal in shot as well as a possible
    // cross. Pan less towards the far wing: perspective puts more of the
    // field behind the focus than in front of it. At the corner, aim a
    // third of the way to the far touchline or two thirds to the near one.
    const depth = THREE.MathUtils.smoothstep(Math.abs(x), pitch.length / 12, pitch.length / 3)
    const cross = depth * THREE.MathUtils.smoothstep(Math.abs(y), 0, pitch.width * .4)
    // Share the view with the penalty spot (about a tenth of the pitch
    // from the goal line). Pull back up to 9 m to clear both posts.
    const area = Math.sign(x) * pitch.length * .4
    const focus = y * (.5 + y / (3 * pitch.width))
    return { x: lerp(clamp(x, -pitch.length/2 + 6, pitch.length/2 - 6), area, .5 * cross),
      y: clamp(lerp(y, focus, depth), -pitch.width/2 + 6, pitch.width/2 - 6),
      distance: 49 + clamp(flight * .65, 0, 8) + 9 * cross }
  })
  return (time: number) => {
    const i = Math.floor(time), a = centres[i], b = cuts.has(i+1) ? a : centres[i+1] ?? a, u = time-i
    const x = lerp(a.x,b.x,u), y = lerp(a.y,b.y,u)
    if (goal) {
      // Clear the bar down to the turf 1.5 m from the line. Follow the
      // ball into the goal, but as play recedes keep the feet of a keeper
      // two metres off the line above the bottom tenth of the screen.
      const setback = 5.5
      const height = (pitch.goalHeight + .11) * (1 + setback / 1.5)
      camera.position.set(end * (pitch.length / 2 + setback), height, clamp(y * .18, -3.5, 3.5))
      camera.fov = 64
      const range = Math.hypot(x - camera.position.x, y - camera.position.z)
      const lower = Math.atan(.8 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
      const tilt = Math.max(Math.atan2(height - .8, range), Math.atan2(height, setback + 2) - lower)
      camera.lookAt(x, height - Math.tan(tilt) * range, y)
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
