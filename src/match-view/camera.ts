import * as THREE from 'three'
import { field, type Pitch, type Point } from '../small-match/model.ts'
import { TICK_HZ, type Frame } from '../types.ts'

export type Angle = 'Broadcast' | 'Tactical' | 'Wide'
const x = field.length / 2, y = field.width / 2
const clamp = THREE.MathUtils.clamp
const mix = THREE.MathUtils.lerp

// The replay is already recorded. A forward and backward filter gives the
// camera a gentle lead into a pass without feeding any information to a player.
function smooth(values: number[], seconds: number) {
  const follow = 1 - Math.exp(-1 / (seconds * TICK_HZ))
  for (let i = 1; i < values.length; i++) values[i] = mix(values[i - 1], values[i], follow)
  for (let i = values.length - 2; i >= 0; i--) values[i] = mix(values[i + 1], values[i], follow)
  return values
}

export function broadcast(frames: Frame[], aspect: number, portrait = aspect < .94) {
  const distance = 30, aimHeight = .65
  const sine = portrait ? .76 : .51, depth = Math.sqrt(1 - sine * sine)
  const eye = new THREE.Vector3(portrait ? -depth : 0, sine, portrait ? 0 : depth).multiplyScalar(distance)
  const camera = new THREE.PerspectiveCamera(30, aspect, 1, 100)
  if (portrait) camera.up.set(1, 0, 0)
  camera.position.copy(eye)
  camera.lookAt(0, 0, 0)

  // The ball leads the shot. Include the team shape so a long clearance or
  // sudden placement does not pan straight past the supporting players.
  function centre(axis: keyof Point, limit: number) {
    return smooth(frames.map(({ players, ball }) => {
      const average = players.reduce((sum, p) => sum + p[axis], 0) / players.length
      return clamp(mix(average, ball[axis], .62), -limit, limit)
    }), .36)
  }
  const cx = centre('x', x * .67), cy = centre('y', y * .57)
  const widths = frames.map((f, i) => {
    // Horizontal half-width at the focus plane. Project feet, heads and ball
    // into camera space, allowing for a foreshortened far touchline.
    let half = portrait ? Math.max(6.4, aspect * 10.5) : Math.max(11.6, aspect * 5.9)
    function include(p: Point, height: number) {
      const dx = p.x - cx[i], dy = p.y - cy[i], h = height - aimHeight
      const u = portrait ? dy : dx, v = portrait ? -dx : dy
      const scale = distance / (distance - depth * v - sine * h)
      half = Math.max(half, scale * Math.max(Math.abs(u), Math.abs(h * depth - v * sine) * aspect) * 1.16)
    }
    for (const p of f.players) {
      include(p, 0)
      include(p, 2.2)
    }
    include(f.ball, f.ball.z)
    if (Math.abs(cx[i]) > x * .45) {
      for (const side of [-1, 1]) {
        const post = { x: Math.sign(cx[i]) * (x + 1.25), y: side * field.goalWidth / 2 }
        include(post, 0)
        include(post, field.goalHeight)
      }
    }
    return half
  })
  // Open up before a wide play. Ease back in more slowly than the pan.
  const drift = 2 / TICK_HZ
  for (let i = 1; i < widths.length; i++) widths[i] = Math.max(widths[i], widths[i - 1] - drift)
  for (let i = widths.length - 2; i >= 0; i--) widths[i] = Math.max(widths[i], widths[i + 1] - drift)
  smooth(widths, .42)

  return (tick: number) => {
    const i = Math.floor(tick), j = Math.min(frames.length - 1, i + 1)
    const at = (values: number[]) => mix(values[i], values[j], tick - i)
    camera.position.set(eye.x + at(cx), eye.y + aimHeight, eye.z + at(cy))
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(at(widths) / (aspect * distance)))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return camera
  }
}

export function fixed(angle: 'Wide' | 'Tactical', aspect: number, portrait = aspect < .94, pitch: Pitch = field) {
  const x = pitch.length / 2, y = pitch.width / 2
  const width = portrait ? y + 1.45 : x + 2, height = portrait ? x + 2 : y + 1.45
  const tactical = angle === 'Tactical'
  const rise = tactical ? 1 : clamp(width / height / aspect, .54, .83)
  const right = Math.max(width, (height * rise + 2.2 * Math.sqrt(1 - rise ** 2)) * aspect)
  const top = right / aspect
  const camera = new THREE.OrthographicCamera(-right, right, top, -top, 1, 200)
  const depth = 80 * Math.sqrt(1 - rise ** 2)
  camera.position.set(portrait ? -depth : 0, 80 * rise, portrait ? 0 : depth)
  camera.up.set(portrait ? 1 : 0, 0, portrait ? 0 : -1)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return () => camera
}
