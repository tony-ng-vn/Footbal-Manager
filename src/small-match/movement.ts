import { nearbyPost } from './rules/frame.ts'
import { sin, cos, atan2 } from './angles.ts'
import { DT } from '../physics/types.ts'
import { OFFSET } from '../possession.ts'
import { approachTime, bodyRadius, running, swingLimit, type Boot, type Intent, type Motor, type Pitch, type Runner } from './model.ts'

// Match the possession drill's ground limits. Contact uses a single effective
// boot, with a separate prepared striking speed along the achieved heading.
const { speed: SPEED, acceleration: ACCEL, turn: TURN } = running
const DIAMETER = 2 * bodyRadius
const PREPARE = Math.round(swingLimit.prepare / DT), SLEW = swingLimit.acceleration
// Within a chain of touching bodies, exit early once
// closing speeds settle, with a finite budget even for coincident starts.
const MAX_PASSES = 80
const limit = (value: number, max: number) => Math.max(-max, Math.min(max, value))
const wrap = (angle: number) => atan2(sin(angle), cos(angle))
const byId = (a: Runner, b: Runner) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0
type Gait = Pick<Boot, 'phase' | 'plant' | 'swing'> & { preparationSteps: number, load?: Boot['load'], released?: number, loadedSide?: number }

export type Legs = Map<string, Gait>

function capSpeed(p: Runner) {
  const squared = p.vx * p.vx + p.vy * p.vy
  if (squared <= SPEED * SPEED) return false
  const scale = SPEED / Math.sqrt(squared)
  p.vx *= scale
  p.vy *= scale
  return scale < 1 - 1e-10
}

function steer(p: Runner, intent: Intent, plant: Gait['plant'], braking = .8 * ACCEL) {
  p.facing += limit(wrap(intent.facing - p.facing), TURN * DT)
  if (plant) {
    const dx = intent.target.x - p.x, dy = intent.target.y - p.y
    const d = Math.hypot(dx, dy)
    const forward = (dx * cos(p.facing) + dy * sin(p.facing)) / (d || 1)
    // Backpedal and sidestep at half pace. Leave braking room for flight
    // between running steps, then walk the last metre into position.
    const pace = SPEED * (.5 + .5 * Math.max(0, forward))
    const rate = d ? Math.min(pace / d, Math.sqrt(2 * braking / d), 1 / approachTime) : 0
    const ax = dx * rate - p.vx, ay = dy * rate - p.vy
    const change = Math.min(1, ACCEL * DT / (Math.hypot(ax, ay) || 1))
    p.vx += ax * change
    p.vy += ay * change
  }
  capSpeed(p)
}

// Constrain velocity before integrating. A late position correction would
// teleport a boot through the ball. Each equal-mass pair shares excess closing
// speed along its normal, leaving tangential movement free to slide past.
function collide(players: Runner[], pitch?: Pitch) {
  const pairs: { a: Runner, b?: Runner, nx: number, ny: number, closing: number }[] = []
  let budget = MAX_PASSES
  const reach = DIAMETER + 2 * SPEED * DT
  for (let i = 0; i < players.length; i++) {
    const post = nearbyPost(players[i], reach / 2, pitch)
    if (post) {
      // A pressure chain pinned at one end converges more slowly. Still
      // exit as soon as no contact would close or exceed the speed cap.
      budget = 2 * MAX_PASSES
      pairs.push({ a: players[i], nx: -post.normal.x, ny: -post.normal.y,
        closing: Math.max(-2, (post.distance - DIAMETER / 2) / DT) })
    }
    for (let j = 0; j < i; j++) {
      let a = players[j], b = players[i]
      if (Math.abs(b.x - a.x) >= reach || Math.abs(b.y - a.y) >= reach) continue
      if (a.id > b.id) [a, b] = [b, a]
      const dx = b.x - a.x, dy = b.y - a.y
      const d = Math.hypot(dx, dy)
      if (d >= reach) continue
      // Even coincident starts must separate over time, within the speed cap.
      pairs.push({ a, b, nx: d ? dx / d : 1, ny: d ? dy / d : 0,
        closing: Math.max(-2, (d - DIAMETER) / DT) })
    }
  }
  // A third player can push a pair back together. Revisit only nearby pairs
  // in a stable order, without sorting the whole roster on every step.
  if (!pairs.length) return
  if (pairs.length > 1) pairs.sort((p, q) => byId(p.b ?? p.a, q.b ?? q.a) || byId(p.a, q.a))
  let capping = false
  for (let pass = 0; pass < 2 * budget; pass++) {
    let changed = false
    for (const { a, b, nx, ny, closing } of pairs) {
      const excess = (a.vx - (b?.vx ?? 0)) * nx + (a.vy - (b?.vy ?? 0)) * ny - closing
      if (excess <= 1e-8) continue
      // Two players share the impulse. Against a fixed post the runner
      // takes all of it, leaving motion along the face unconstrained.
      const delta = b ? .5 * excess : excess
      a.vx -= delta * nx
      a.vy -= delta * ny
      if (b) {
        b.vx += delta * nx
        b.vy += delta * ny
      }
      changed = true
    }
    // Opposing impulses can cancel. Capping an intermediate velocity would
    // spuriously slow a runner squeezed from both sides.
    // Reserve a second pass budget for contacts disturbed by the speed cap.
    if (!changed || pass >= budget) capping = true
    if (!capping) continue
    for (const p of players) if (capSpeed(p)) changed = true
    if (!changed) break
  }
}

function advance(p: Runner, intent: Intent, gait: Gait): Boot {
  p.x += p.vx * DT
  p.y += p.vy * DT
  const speed = Math.hypot(p.vx, p.vy)
  p.speed = speed
  // One half-cycle per step. Walking always has support. At full pace
  // about a fifth of each step is spent coasting between plants.
  const stepLength = .45 + .21 * speed
  // Once the loaded leg releases, swing can continue without translation.
  // 14 rad/s corresponds to completing a half cycle in about 225 ms.
  const progress = Math.PI * speed * DT / stepLength
  gait.phase = (gait.phase + (gait.load && !gait.plant ? Math.max(progress,14*DT) : progress)) % (2 * Math.PI)
  const support = cos(gait.phase)
  // Keep the contact arc within the horizontal span of a bent leg.
  // Faster strides spend the remaining travel in flight.
  const flight = gait.load ? Math.max(0,cos(Math.PI*.5*Math.min(1,.95/stepLength)))
    : .3 * Math.max(0, speed - 2) / (SPEED - 2)
  gait.plant = Math.abs(support) < flight ? 0 : support > 0 ? -1 : 1

  // Release an exhausted stance. Keep coasting until the opposite foot
  // lands, rather than moving a loaded ankle to catch up to the pelvis.
  if (gait.load && gait.plant && gait.loadedSide===gait.plant &&
      Math.hypot(p.x-gait.load.x,p.y-gait.load.y)>.55 && speed>.25) {
    gait.released=gait.plant
  }
  if (gait.plant && gait.plant===gait.released && speed>.25) gait.plant=0
  else if (gait.plant) gait.released=undefined

  // Only a planted, aligned command can wind up. The prepared speed
  // decays at the same finite rate if support or the command disappears.
  const aligned = Math.abs(wrap(intent.facing - p.facing)) <= .2
  gait.preparationSteps = intent.swing > 0 && aligned && gait.plant ? gait.preparationSteps + 1 : 0
  const target = gait.preparationSteps > PREPARE ? Math.min(12, intent.swing) : 0
  gait.swing += limit(target - gait.swing, SLEW * DT)
  return { ...(gait.load && {load:gait.load}), x: p.x + OFFSET * cos(p.facing), y: p.y + OFFSET * sin(p.facing),
    phase: gait.phase, plant: gait.plant, swing: gait.swing }
}

// Project the centre of mass to mid-stance and place the foot against
// the intended impulse. Reuse steer for the velocity request and speed cap.
// The anchor is fixed until the next stance. This is a force envelope,
// not a simulation of joint torques. Yaw rate assumes constant inertia.
function push(p:Runner, intent:Intent, g:Gait) {
  const old=g.load, side=g.plant, angle=p.facing, vx=p.vx, vy=p.vy
  const gap=wrap(intent.facing-angle)
  const torque=65
  const desired=limit(gap/DT,Math.min(TURN,Math.sqrt(2*torque*Math.abs(gap))))
  const prior=old?.yaw ?? 0
  const yaw=prior+(side ? limit(desired-prior,torque*DT) : 0)
  steer(p,intent,side,3.6)
  p.facing=angle+yaw*DT
  const dx=(p.vx-vx)/DT,dy=(p.vy-vy)/DT
  let x=old?.x ?? p.x,y=old?.y ?? p.y,heading=old?.heading ?? angle
  if(side && side!==old?.side){
    const speed=Math.hypot(vx,vy)
    const t=old ? Math.min(.22,.47/(speed||1)) : 0
    g.loadedSide=side
    heading=angle+yaw*t
    const sx=vx*t-.018*dx-side*.105*sin(heading)
    const sy=vy*t-.018*dy+side*.105*cos(heading)
    const s=Math.min(1,.46/(Math.hypot(sx,sy)||1))
    x=p.x+sx*s
    y=p.y+sy*s
  }
  // A boot already trailing the body offers little braking leverage.
  const length=Math.hypot(dx,dy)
  const leverage=((p.x-x)*dx+(p.y-y)*dy)/(length||1)
  const authority=Math.max(.3,Math.min(1,.82+1.4*leverage))
  const scale=Math.min(1,authority*ACCEL/(length||1))
  const ax=old?.ax??0,ay=old?.ay??0
  const rx=dx*scale-ax,ry=dy*scale-ay
  const slew=Math.min(1,(old?.side ? 110 : 290)*DT/(Math.hypot(rx,ry)||1))
  const fx=side ? ax+slew*rx : 0,fy=side ? ay+slew*ry : 0
  p.vx=vx+fx*DT
  p.vy=vy+fy*DT
  capSpeed(p)
  g.load={x,y,heading,side,yaw,ax:(p.vx-vx)/DT,ay:(p.vy-vy)/DT}
}

export function motor(legs: Legs = new Map(), grounded=false): ReturnType<Motor> {
  return (players, intents, pitch) => {
    for (const [i, p] of players.entries()) {
      let gait = legs.get(p.id)
      if (!gait) {
        gait = { phase: 0, plant: -1, preparationSteps: 0, swing: 0 }
        legs.set(p.id, gait)
      }
      if (grounded) push(p,intents[i],gait)
      else steer(p, intents[i], gait.plant)
    }
    collide(players, pitch)
    return players.map((p, i) => advance(p, intents[i], legs.get(p.id)!))
  }
}
