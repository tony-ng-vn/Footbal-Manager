import { Quaternion, Vector3 } from 'three'
import { Animator, makeClips } from '../../../src/body/animation.ts'
import { leftFooted } from '../../../src/body/contacts.ts'
import { actions } from '../../../src/body/movement.ts'
import { DT, RADIUS } from '../../../src/physics/types.ts'

export const eventStep = h => h.k + h.fraction
export const samePlant = (p, q) => !!p && !!q && p.x === q.x && p.y === q.y && p.heading === q.heading
export const centre = p => new Vector3(p.x, p.z + RADIUS, p.y)
export const point = p => new Vector3(p.x, p.z, p.y)

export function player(model, motion) {
  const actor = new Animator(model, makeClips(motion), makeClips(leftFooted(motion), ['Kick'])[0])
  const idle = motion.tracks.Idle.duration
  return (run, step) => {
    const f = frameAt(run.frames, step, idle)
    // Same inputs as feet/rig.mjs, including its normal leg IK. No ball,
    // contact target, secondary support constraint or inferred swing.
    actor.pose({ ...f, y: 0, facing: 0, turnRate: 0, acceleration: 0, speed: f.vx },
      undefined, run.cases.reference.input.side === 'Left')
    return f
  }
}

// Absolute 120 Hz coordinates. Keep recorded anchors only while shared and
// interpolate the gait clocks forward across wraps, independently of the kick.
export function frameAt(frames, step, idle) {
  const k = Math.floor(step), a = frames[k]
  if (k === step) return a
  const b = frames[k+1], t = step-k
  const mix = (x,y) => x + t * (y-x)
  const clock = (x,y,period) => mix(x, y < x ? y+period : y) % period
  const position = (p,q) => ({ x: mix(p.x,q.x), y: mix(p.y,q.y), z: mix(p.z,q.z) })
  const weights = Object.fromEntries(actions.map(key => [key, mix(a.weights[key], b.weights[key])]))
  const boots = a.boots.map((p,i) => {
    const q = b.boots[i]
    return {
      ankle: position(p.ankle,q.ankle), heel: position(p.heel,q.heel), toe: position(p.toe,q.toe),
      clearance: mix(p.clearance,q.clearance), yaw: mix(p.yaw,q.yaw),
      plant: samePlant(p.plant,q.plant) ? p.plant : undefined,
    }
  })
  return { id: a.id, x: mix(a.x,b.x), vx: b.vx, phase: clock(a.phase,b.phase,1),
    idle: clock(a.idle,b.idle,idle), cadence: b.cadence, weights, boots,
    kick: a.kick < 0 || b.kick < 0 ? a.kick : mix(a.kick,b.kick), swing: a.swing }
}

export function ballPath(c) {
  return step => {
    const k = Math.floor(step)
    const a = centre(c.balls[k].position)
    if (k !== step) a.lerp(centre(c.balls[k+1].position),step-k)
    return { position: a, quaternion: new Quaternion() }
  }
}
