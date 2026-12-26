import { Frustum, Matrix4, Vector3, type Camera, type DirectionalLight, type Sphere } from 'three'
import { ballOrientation } from './ball.ts'
import { matchPlayers, skyAndRed } from '../body/match.ts'
import { fullPitch } from '../match-view/ground.ts'
import { displayRadius, stage } from '../match-view/stage.ts'
import { timeline } from '../match-view/timeline.ts'
import { TICK_HZ } from '../types.ts'
import { lookahead as pad, stripTicks as span } from '../eleven/playback.ts'
import type { Archive } from '../eleven/recording.ts'
import type { Fixture } from '../eleven/match.ts'
import type { MatchEvent, Point } from '../small-match/model.ts'
import { cameraTrack, inspectionCamera, type View } from './camera.ts'

// Archive.append only extends these arrays. Check each new time once, including
// across packet boundaries. A late event leaves the full scan in recording order.
type Timed = { time: number }
const orderedThrough = new WeakMap<Timed[], number | false>()

function ordered(events: Timed[]) {
  const checked = orderedThrough.get(events) ?? 0
  if (checked === false) return false
  for (let i = checked; i < events.length; i++) {
    if (!Number.isFinite(events[i].time) || (i > 0 && events[i].time < events[i - 1].time)) {
      orderedThrough.set(events, false)
      return false
    }
  }
  if (checked !== events.length) orderedThrough.set(events, events.length)
  return true
}

function eventBound(events: Timed[], time: number, side: 'start' | 'end') {
  if (!ordered(events)) return side === 'start' ? 0 : events.length
  // Include every tie at either edge of the closed time interval.
  let lo = 0, hi = events.length
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    const t = events[mid].time
    if (t < time || (side === 'end' && t === time)) lo = mid + 1
    else hi = mid
  }
  return lo
}

export function lastTouch(events: MatchEvent[], player: string, time: number) {
  for (let i = eventBound(events, time, 'end') - 1; i >= 0; i--) {
    const e = events[i]
    if (e.player === player && (e.kind === 'strike' || e.kind === 'touch') && e.time <= time) return e
  }
}

// Decode only the current strip. The warm-up overlap supplies cadence, contact
// lead-in and camera lookahead. Never interpolate players across a half-time cut.
export function strip(archive: Archive, config: Fixture, tick: number) {
  const half = config.halfSeconds * TICK_HZ
  const start = tick < half ? 0 : half
  const stop = tick < half ? half : 2 * half
  const end = Math.min(archive.end, stop)
  const block = start + Math.floor((tick - start) / span) * span
  const first = Math.max(start, block - pad), last = Math.min(end, block + span + pad)
  const frames = Array.from({ length: last - first + 1 }, (_, i) => {
    if (tick < half && first + i === half && archive.halfEnd)
      return { ...archive.halfEnd, tick: i, period: 1, beliefs: [] }
    const frame = archive.frame(first + i)
    frame.tick = i
    return frame
  })
  const from = first / TICK_HZ, to = last / TICK_HZ
  const local = <T extends Timed & { kind?: string }>(events: T[]) => events
    .slice(eventBound(events, from, 'start'), eventBound(events, to, 'end'))
    .filter(e => e.time >= from && e.time <= to &&
      (e.time !== config.halfSeconds || (e.kind === 'restart') === (tick >= half)))
    .map(e => ({ ...e, time: e.time - from }))
  const events = local(archive.events)
  const reel = timeline({ seed: config.seed, frames, events, frameHits: local(archive.hits) })
  // Idle follows the absolute clock. The contact solver samples strip-local events.
  const impacts = { events, radius: displayRadius, firstTick: first }
  // The worker can append another packet while this strip is cached.
  // Release a truncated strip before its padding becomes visible.
  const limit = Math.min(block + span, tick < half ? half : Infinity, end < stop ? end - pad + 1 : Infinity)
  return { first, last, block, limit, frames, impacts, reel }
}

// A seek can cross the whole pitch. Cut to the nearer goal as the ball
// enters the opposite third, and hold that end through midfield. Cache
// one byte per tick so a reverse seek reproduces the same camera.
export function goalTrack(archive: Pick<Archive, 'ballX'>, length: number, count: number) {
  const ends = new Int8Array(count)
  let next = 0, end = 1
  return (time: number) => {
    while (next <= time) {
      const x = archive.ballX(next)
      if (Math.abs(x) >= length / 6) end = Math.sign(x)
      ends[next++] = end
    }
    return ends[Math.floor(time)]
  }
}

// A player outside the shot can still shade the turf or another player.
// Sweep the rig along the stage's fixed sunlight. Reject only when the
// entire sweep lies outside a single plane of the current camera.
function playerVisibility(sun: DirectionalLight) {
  const { camera, mapSize, radius, normalBias, bias } = sun.shadow
  const ray = sun.target.position.clone().sub(sun.position)
  const texel = Math.hypot((camera.right - camera.left) / mapSize.x,
    (camera.top - camera.bottom) / mapSize.y) / camera.zoom
  // PCF disk plus one bilinear texel, in world metres.
  const filter = (radius + 1) * texel + Math.abs(normalBias) + Math.abs(bias) * (camera.far - camera.near)
  const frustum = new Frustum(), matrix = new Matrix4()
  const start = new Vector3(), end = new Vector3()
  function inView(p: Point, bounds: Sphere) {
    // The 1.48 m rig sphere plus 0.30 m of hip travel also covers the
    // boot patches (ankle-to-toe midpoint plus a 0.26 m half-diagonal).
    const reach = bounds.radius + .3 + filter
    start.set(p.x, bounds.center.y, p.y)
    // The bottom of the same rig bound lies below the turf and terraces.
    // Two radii cover a ray from the highest caster to the lowest receiver.
    end.copy(start).addScaledVector(ray, -2 * reach / ray.y)
    for (const plane of frustum.planes) {
      if (plane.distanceToPoint(start) < -reach && plane.distanceToPoint(end) < -reach) return false
    }
    return true
  }
  return (view: Camera) => {
    // The orthographic cameras frame the full pitch, including inspection.
    if (view.projectionMatrix.elements[15] || ray.y >= 0) return
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse))
    return inView
  }
}

export async function presentation(canvas: HTMLCanvasElement, archive: Archive, config: Fixture) {
  if (!canvas.getContext('webgl2', { antialias: true, alpha: false }))
    throw new Error('WebGL 2 is unavailable. Enable graphics acceleration and reload the match.')
  const cast = await matchPlayers(skyAndRed)
  const pitch = { ...fullPitch, ...config.pitch }
  const { renderer, world, ball, sun } = stage(canvas, pitch, cast.group)
  const visibility = playerVisibility(sun)
  ball.name = 'Match ball'
  const orient = ballOrientation(archive)
  const behind = goalTrack(archive, pitch.length, 2 * config.halfSeconds * TICK_HZ + 1)
  let current: ReturnType<typeof strip> | undefined
  let camera: Camera
  let shot: ((time: number) => Camera) | undefined
  let width = 0, height = 0, angle: View | undefined, goalEnd = 1
  const projected = new Vector3()
  function draw(at: number, view: View, crossing?: MatchEvent, inspection?: DOMRect) {
    // Score and controls use the result tick. Hold the last pre-placement
    // camera and the real fractional pose at the instant of the crossing.
    const tick = crossing ? Math.min(at - 1e-6, crossing.time * TICK_HZ) : at
    const w = canvas.clientWidth, h = canvas.clientHeight
    const resized = width !== w || height !== h
    if (resized) {
      width = w
      height = h
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2_300_000 / (w*h))))
      renderer.setSize(w, h, false)
    }
    let reload = false
    if (!current || tick < current.block || tick >= current.limit) {
      current = strip(archive, config, tick)
      cast.prepare(current.frames, false, current.impacts)
      reload = true
    }
    const t = Math.min(tick, current.last) - current.first
    const sample = current.reel.pose(t)
    const pose = crossing ? { ...sample, ball: { ...sample.ball, ...crossing.position } } : sample
    const end = view === 'Behind goal' ? behind(tick) : 1
    if (resized || reload || view !== angle || end !== goalEnd) {
      goalEnd = end
      angle = view
      shot = undefined
    }
    if (inspection) camera = inspectionCamera(pitch, width, height, inspection)
    else {
      shot ??= cameraTrack(current.frames, pitch, width / height, view, goalEnd, current.reel.cuts, height)
      camera = shot(t)
    }
    const inView = visibility(camera)
    cast.update(pose, camera, height, false, inView)
    ball.position.set(pose.ball.x, pose.ball.z + displayRadius, pose.ball.y)
    orient(current.first + t, ball.quaternion)
    renderer.render(world, camera)
    // Visibility belongs to this draw only. Keep all 22 roots inspectable.
    if (inView) for (const mesh of cast.group.children) mesh.visible = true
    const absolute = Math.floor(at)
    const picture = crossing ? archive.frame(absolute) : current.frames[Math.floor(t)]
    return { pose, picture, absolute }
  }
  function project(p: Point, y = 0) {
    projected.set(p.x, y, p.y).project(camera)
    return { x: (1 + projected.x) * width / 2, y: (1 - projected.y) * height / 2, depth: projected.z }
  }
  return { draw, project }
}
