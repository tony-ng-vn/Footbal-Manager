import { sin, cos, hypot, atan2, clamp, wrap, PI, type State } from './motion.ts'
import type { Frame } from '../../src/types.ts'
import type { Boot, MatchEvent } from '../../src/small-match/model.ts'
type Command = [number, number, number, number?, string?]
const run: Command = [2, 3, 0],
  stop: Command = [1.7, 0, 0],
  pass: Command = [2, 0, 0, 0, 'touch'],
  shot: Command = [2, 0, 0, 0, 'strike']
export const scripts: Record<string, Command[]> = {
  'Continuous drill': [
    [1, 0, 0],
    [2, 1.4, 0],
    run,
    [2, 6, 0],
    stop,
    run,
    [1.6, 3, 45],
    [1.6, 3, -45],
    [2, 3, 135],
    [1, 2, 75],
    [1, 2, 165],
    [1, 1.4, 90, 0],
    [1, 1.4, -90, 0],
    run,
    pass,
    [2, 2, 90],
    run,
    pass,
    [1.5, 2, -90],
    run,
    shot,
  ],
  'Idle to walk': [
    [1.2, 0, 0],
    [3, 1.4, 0],
  ],
  'Walk to jog': [[2, 1.4, 0], run],
  'Jog to sprint': [run, [2.5, 6, 0]],
  'Sudden stop': [[2.5, 6, 0], stop],
  '45 degree cut': [run, [2, 3, 45]],
  '90 degree cut': [run, [2, 3, -90]],
  Reversal: [run, [2.5, 3, 180]],
  Zigzag: [run, [1, 3, 50], [1, 3, -50], [1, 3, 50], [1, 3, -50]],
  'Defensive shuffle': [
    [1.6, 1.4, 90, 0],
    [1.6, 1.4, -90, 0],
    [1.6, 1.4, 90, 0],
  ],
  Receive: [run, [1, 1.4, 0], pass],
  'Receive and turn': [run, pass, [2, 3, 90]],
  'Run and kick': [run, shot],
  'Free movement': [],
  'Validation cut': [
    [1.3, 2.3, 0],
    [1.5, 3.7, -63],
    [1, 1.2, 22],
    [2, 0, 22],
  ],
}
export type Cue = { dx: number; dz: number; face: number; kick: number; event?: string }
export function tape(name: string) {
  return scripts[name].flatMap(([seconds, v, a, b = a, event]) =>
    Array.from({ length: Math.round(seconds * 60) }, (_, i) => ({
      dx: v * sin((a * PI) / 180),
      dz: v * cos((a * PI) / 180),
      face: (b * PI) / 180,
      kick: event === 'strike' && i >= 25 && i < 97 ? i - 25 : -1,
      event: i === 61 ? event : undefined,
    })),
  )
}
// Separate steering presets for the lab. All observe only the active command.
export function advancePath(c: Cue, method: number, previous?: State) {
  let { x, z, h, v, w } = previous ?? { x: 0, z: 0, h: 0, v: 0, w: 0 }
  const diff = hypot(c.dx - v, c.dz - w),
    turn = wrap(c.face - h)
  const brake = v * (c.dx - v) + w * (c.dz - w) < 0
  const accel = brake ? [8, 7, 7.5][method] : [5, 4.6, 4.9][method]
  const factor = Math.min(1, accel / 60 / (diff || 1))
  v += (c.dx - v) * factor
  w += (c.dz - w) * factor
  h += clamp(turn, [3.7, 3, 3.3][method] / 60)
  x += v / 60
  z += w / 60
  return { ...c, x, z, h, v, w, s: hypot(v, w) }
}
export function path(cues: Cue[], method: number) {
  const out: State[] = []
  for (const c of cues) out.push(advancePath(c, method, out.at(-1)))
  return out
}
export function recording(points: State[], cues: Cue[], count = 1) {
  const reference = path(cues, 0)
  const balls = points.map(() => ({ x: 1000, y: 1000, z: 0 })),
    events: MatchEvent[] = []
  cues.forEach(({ event }, i) => {
    if (!event) return
    const p = reference[i],
      strike = event === 'strike'
    const x = p.x + 0.43 * sin(p.h) - 0.12 * cos(p.h),
      y = p.z + 0.43 * cos(p.h) + 0.12 * sin(p.h)
    events.push({
      time: i / 60,
      kind: strike ? 'strike' : 'touch',
      player: '0',
      team: 0,
      position: { x, y },
    })
    for (let k = Math.max(0, i - 100); k < Math.min(points.length, i + 110); k++) {
      const t = (k - i) / 60,
        d = t < 0 ? (strike ? 0 : -4 * t) : strike ? 9 * t - 1.2 * t * t : 0.18 * (1 - Math.exp(-6 * t))
      balls[k] = { x: x + d * sin(p.h), y: y + d * cos(p.h), z: 0 }
    }
  })
  const pose = (i: number) => {
    const p = points[i]
    return {
      tick: i / 3,
      ball: balls[i],
      players: Array.from({ length: count }, (_, n) => ({
        id: String(n),
        team: 0 as const,
        keeper: false,
        number: 9,
        x: p.x + (n % 6) * 1.5,
        y: p.z + Math.floor(n / 6) * 2,
        speed: p.s,
        facing: PI / 2 - p.h,
      })),
    }
  }
  const frames: (Frame & { boots?: Boot[] })[] = []
  let phase = 0
  for (let i = 0; i < points.length; i += 3) {
    const f = pose(i),
      p = points[i]
    phase += ((p.s / Math.max(1.44, Math.min(3.2, p.s * 0.55 + 0.6))) * PI) / 10
    frames.push(
      events.length
        ? {
            ...f,
            boots: [
              { x: p.x, y: p.z, phase, plant: p.s < 0.25 ? -1 : Math.cos(phase) > 0 ? -1 : 1, swing: 0 },
            ],
          }
        : f,
    )
  }
  return { pose, frames, events, balls }
}
