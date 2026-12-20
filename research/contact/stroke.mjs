// Experimental single-axis stroke. This controller sees only the runner
// and their request. No ball, opponent, visual landmarks or contact flags.
import { DT,RADIUS } from '../../src/physics/types.ts'
import { OFFSET } from '../../src/possession.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { cos,sin } from '../../src/small-match/angles.ts'
import { motor } from '../../src/small-match/movement.ts'

// Test scales from a fitted kick and the reach screen. back/end are
// distances from the runner to the disc centre, independent of ball size.
export const limits = { back:.11, end:.59, drive:110, brake:130, speed:8.9 }
const { back, drive, brake, speed } = limits
const front = .54
const clamp = (x,limit) => Math.max(-limit,Math.min(limit,x))

// Speed that can stop before crossing the endpoint, allowing a discrete
// step of travel. Apply acceleration before advancing just as the root does.
function advance(s,goal,limit,accel,brake) {
  const error = goal-s.reach
  const dv = brake*DT
  const remaining = Math.abs(error)/DT
  const n = Math.max(1, Math.ceil((Math.sqrt(1+8*remaining/dv)-1)/2))
  const stopping = remaining/n+dv*(n-1)/2
  const desired = Math.sign(error)*Math.min(limit,stopping)
  s.speed += clamp(desired-s.speed,(Math.abs(desired)>Math.abs(s.speed) ? accel : brake)*DT)
  s.reach += s.speed*DT
  return Math.abs(goal-s.reach)<1e-5 && Math.abs(s.speed)<.01
}

// Estimate when the foot passes the middle of its stroke. The desired
// body destination comes from the current request. It can be wrong.
function approaching(p,q,forward,mode) {
  if (mode==='stroke') return true
  const midpoint = (front-back)/2
  const relative = Math.min(speed,Math.sqrt(2*drive*midpoint),q.swing-forward)
  if (relative<=0) return mode==='reach'
  const duration = midpoint/relative + .5*relative/drive
  if (mode==='reach') {
    // At the end of acceleration, could the effective disc meet the
    // intended stance? Do not require the root to reach the spot first.
    const x = q.target.x-p.x-p.vx*duration
    const y = q.target.y-p.y-p.vy*duration
    return Math.hypot(x,y)<=contactDistance
  }
  const time = Math.min(duration,p.speed/9)
  const along = time*(1-.5*9*time/(p.speed||1))
  return Math.hypot(q.target.x-p.x-p.vx*along,q.target.y-p.y-p.vy*along)<=RADIUS
}

export function stroke(legs,mode,states = new Map(),end = front,approach,body = motor) {
  const move = body(legs)
  const returnSpeed = approach?.returnSpeed ?? 3.3
  return (players,intents,...pitch) => {
    // An optional run-up changes only the destination used to steer.
    // The swing still aims for the stance that was actually requested.
    const run = approach ? intents.map((q,i)=>approach.steer(q,players[i],legs.get(players[i].id))) : intents
    const boots = move(players,run,...pitch)
    for (const [i,p] of players.entries()) {
      const boot = boots[i], q = intents[i]
      const ready = legs.get(p.id).preparationSteps
      // The underlying leg can still be wound up after the actual stroke
      // has returned. Never publish this reserve without forward motion.
      const prepared = boot.swing
      boot.swing = 0
      let s = states.get(p.id)
      if (!s) {
        if (!ready) continue
        s = { reach:OFFSET,speed:0,stage:'draw' }
        states.set(p.id,s)
      }
      const x = cos(p.facing), y = sin(p.facing)
      const forward = p.vx*x + p.vy*y
      if (!q.swing && s.stage==='draw') s.stage = 'return'
      // Support or preparation can disappear before extension finishes.
      // Continue integrating the last speed during braking. Returning at
      // once would freeze the boot for a step, then release stale momentum.
      if (s.stage==='drive' && (!q.swing || !prepared)) s.stage = 'brake'
      if (s.stage==='draw') {
        const drawn = advance(s,back,3.3,60,60)
        // During wind-down the reserve can be positive and still too
        // small to extend the leg relative to the approaching runner.
        const threshold = approach?.waitForDrive ? Math.max(0,forward) : 0
        if (drawn && ready && prepared>threshold && approaching(p,q,forward,mode==='damped'?'reach':mode)) {
          s.stage = 'drive'
        }
      } else if (s.stage==='drive') {
        const pace = Math.min(speed,Math.max(0,prepared-forward))
        if (advance(s,end,pace,drive,brake)) s.stage = 'return'
      } else if (s.stage==='brake') {
        advance(s,end,0,drive,brake)
        if (s.speed===0) s.stage = 'return'
      } else if (advance(s,OFFSET,returnSpeed,60,60) && (q.swing===0 || s.released)) {
        states.delete(p.id)
      }
      // A cancelled request can only spend existing forward momentum.
      // Preserve the shared motor's wind-down and the solver's spent gate.
      if ((s.stage==='drive' || s.stage==='brake') && s.speed>0) boot.swing = prepared
      // The player can release and ask again before the return has ended.
      // Remember only the zero-command, zero-output condition used by
      // the solver. No queued kick. A new draw still needs a live request
      // after the foot has stopped at neutral.
      if (approach?.rememberRelease && !q.swing && !boot.swing) s.released = true
      boot.x += (s.reach-OFFSET)*x
      boot.y += (s.reach-OFFSET)*y
      if (mode==='damped') {
        // Facing is continuous across ±pi. Delay redirection while the
        // lever is extended, down to zero lag at ordinary walking reach.
        const delay = Math.max(0,s.reach-OFFSET)/3.3
        s.yaw = p.facing+((s.yaw??p.facing)-p.facing)*delay/(DT+delay)
        boot.x += s.reach*(cos(s.yaw)-x)
        boot.y += s.reach*(sin(s.yaw)-y)
      }
    }
    return boots
  }
}
