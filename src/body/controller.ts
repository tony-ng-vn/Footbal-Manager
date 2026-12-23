import { DT, RADIUS, type Ball, type Environment, type Vec } from '../physics/types.ts'
import { advance } from '../physics/motion.ts'
import { impact } from '../physics/strike.ts'
import { atan2, cos, sin } from '../small-match/angles.ts'
import { actions, footWidth, type Movements, type Weights } from './movement.ts'

export type Point = { x: number, y: number }
export interface Input {
  direction?: Point
  target?: Point
  speed?: number
  strafe?: boolean
  turn?: number
  kick?: boolean
}
type Anchor = Point & { heading:number }
export type Boot = {
  ankle: Vec, heel: Vec, toe: Vec, clearance: number
  yaw: number, plant?: Anchor
  release?: Anchor & { t:number, step:boolean }
}
export type Athlete = Point & {
  vx: number, vy: number, facing: number, speed: number, turnRate: number, acceleration: number
  retreat?: { weight: number, phase: number }
  phase: number, cadence: number, idle: number, kick: number, pending: boolean
  weights: Weights, boots: [Boot, Boot]
}
export type World = {
  tick: number, player: Athlete, ball: Ball, orientation: [number,number,number,number],
  touch?: { tick: number, side: 'Left' | 'Right', position: Vec, speed: number }
}

const pitch: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }
const zero = (): Vec => ({ x:0, y:0, z:0 })
const boot = (): Boot => ({ ankle:zero(), heel:zero(), toe:zero(), clearance:0, yaw:0 })
const clamp = (t: number) => Math.min(1,Math.max(0,t))
const ease = (t: number) => clamp(t)**2 * (3 - 2*clamp(t))
const ACCEL = 9, TURN = 5.5
export const wrap = (a: number) => atan2(sin(a), cos(a))

// World XY uses pitch coordinates, +Z is height. At heading zero, left is -Y.
function offset(p: Athlete, left: number, up: number, forward: number): Vec {
  const c = cos(p.facing), s = sin(p.facing)
  return { x:p.x+forward*c+left*s, y:p.y+forward*s-left*c, z:up }
}

export function placeBall(p: Athlete, forward = .46, left = -.25): Ball {
  return { position:offset(p,left,0,forward), velocity:zero(), spin:zero() }
}

export function initialWorld(m: Movements): World {
  const player: Athlete = {
    x:0, y:0, vx:0, vy:0, facing:Math.PI/2, speed:0, turnRate:0, acceleration:0,
    phase:0, cadence:0, idle:0, kick:-1, pending:false,
    weights:{Idle:1, Walk:0, Jog:0, Sprint:0, SideLeft:0, SideRight:0, Kick:0},
    boots:[boot(),boot()],
  }
  player.boots = sampleBoots(m,player)
  return { tick:0, player, ball:placeBall(player), orientation:[0,0,0,1] }
}

// Blend neighbouring gaits at a common left-plant phase. The weighted stride
// determines cycles per second, so cadence tracks actual ground travel.
export function gait(m: Movements, p: Athlete, strafe: boolean, dt = DT) {
  const { tracks } = m
  const speed = (key: 'Walk'|'Jog'|'Sprint') => tracks[key].stride/tracks[key].duration
  const { weights: w } = p
  const kick = p.kick < 0 ? 0 : ease(p.kick/.16) * ease((tracks.Kick.duration-p.kick)/.16)
  const move = ease(p.speed/speed('Walk')) * (1-kick)
  const jog = clamp((p.speed-speed('Walk'))/(speed('Jog')-speed('Walk')))
  const sprint = clamp((p.speed-speed('Jog'))/(speed('Sprint')-speed('Jog')))
  const lateral = p.vx*sin(p.facing) - p.vy*cos(p.facing)
  const side = strafe ? ease(Math.abs(lateral)/Math.max(.1,p.speed)) : 0
  const forward = move * (1-side)
  const goals: Weights = { Idle:1-kick-move, Walk:forward*(1-jog), Jog:forward*(jog-sprint),
    Sprint:forward*sprint, SideLeft:lateral>0 ? move*side : 0,
    SideRight:lateral<=0 ? move*side : 0, Kick:kick }
  let stride = 0
  for (const key of actions) {
    // Smooth abrupt input changes while keeping the timed swing synchronous.
    w[key] += (goals[key]-w[key]) * (p.kick>=0 ? 1 : 1-Math.exp(-dt/.051))
    stride += w[key]*tracks[key].stride
  }
  p.cadence = Math.min(2.35, p.speed/Math.max(.33,stride))
  p.phase = (p.phase+p.cadence*dt)%1
  p.idle = (p.idle+dt)%tracks.Idle.duration
}

// Only the longitudinal cycles run in reverse. The lateral captures
// already encode their direction and the kick keeps its own clock.
export function reverseWeight(p: Athlete, key: keyof Weights) {
  return key==='Walk'||key==='Jog'||key==='Sprint' ? p.retreat?.weight ?? 0 : 0
}

// Positions come from the same fitted poses as the clips, sampled headlessly.
// The renderer never feeds back bone transforms, camera timing or IK results.
export function sampleBoots(m: Movements, p: Athlete, lock = true): [Boot,Boot] {
  const values = new Float64Array(2*footWidth)
  for (const key of actions) {
    const weight = p.weights[key]
    if (weight < 1e-7) continue
    const {samples, hz, count} = m.tracks[key]
    const reverse = reverseWeight(p,key)
    const frame = key==='Idle' ? p.idle*hz : key==='Kick' ? Math.max(0,p.kick)*hz : p.phase*(count-1)
    for (let pass=0;pass<(reverse ? 2 : 1);pass++) {
      const sample = pass ? p.retreat!.phase*(count-1) : frame
      const part = weight*(pass ? reverse : 1-reverse)
      const k = Math.min(count-2,Math.floor(sample)), t = sample-k
      const cursor = (k+1)*m.width - values.length
      for (let j=0; j<values.length; j++) {
        values[j] += part*((1-t)*samples[cursor+j] + t*samples[cursor+j+m.width])
      }
    }
  }
  function foot(index: number): Boot {
    const start = index*footWidth
    const at = (j: number) => offset(p,values[j],values[j+1],values[j+2])
    const b: Boot = { ankle:at(start), heel:at(start+3), toe:at(start+6), clearance:values[start+9], yaw:0 }
    const base = offset(p,values[start+10],0,values[start+11])
    const heading = p.facing-values[start+12]
    const previous = p.boots[index]
    // Lift alternate feet for a pivot. During stance lock the support point
    // and heading. On a hard change of direction take a short recovery step
    // before the planted foot would be pulled beyond a comfortable reach.
    let lift = Math.max(0,sin((p.phase+index*.5)*2*Math.PI)) *
      .06*clamp(Math.abs(p.turnRate)/2)*clamp(1-p.speed/1.4)
    let dx=0, dy=0
    const prior = lock ? previous.plant : undefined
    let release = lock ? previous.release : undefined
    if (prior) {
      dx = prior.x-base.x
      dy = prior.y-base.y
      b.yaw = wrap(prior.heading-heading)
      const recovery = Math.hypot(dx,dy)>.124 || Math.abs(b.yaw)>1.05
      if (b.clearance+lift>.002 || recovery) {
        release = {x:dx,y:dy,heading:b.yaw,t:0,step:recovery && b.clearance+lift<.002}
      } else b.plant = prior
    }
    if (release) {
      const t = Math.min(1,release.t+DT/(release.step?.14:.10))
      const hold = 1-ease(t)
      dx = release.x*hold
      dy = release.y*hold
      b.yaw = release.heading*hold
      if (release.step) lift += .045*sin(t*Math.PI)
      if (t<1) b.release = {...release,t}
    }
    b.clearance += lift
    if (lock && !b.plant && !b.release && b.clearance<=.002) b.plant = {x:base.x,y:base.y,heading}
    const c = cos(b.yaw), s = sin(b.yaw)
    for (const v of [b.ankle,b.heel,b.toe]) {
      const x=v.x-base.x, y=v.y-base.y
      v.x = base.x+dx+x*c-y*s
      v.y = base.y+dy+x*s+y*c
      v.z += lift
    }
    return b
  }
  return [foot(0),foot(1)]
}

function move(m: Movements, p: Athlete, input: Input) {
  if (input.kick && p.kick < 0) p.pending = true
  if (p.pending && p.speed < .03 && p.weights.Idle>.975) {
    p.pending = false
    p.kick = 0
  }
  const wait = p.pending || p.kick >= 0
  const target = !wait && input.target
  const d = wait ? undefined : target ? { x:target.x-p.x, y:target.y-p.y } : input.direction
  const distance = d ? Math.hypot(d.x,d.y) : 0
  const old = p.facing
  let heading = old + (wait ? 0 : (input.turn ?? 0)*DT)
  let vx=0, vy=0
  if (d && distance > .008) {
    if (!input.strafe) heading = atan2(d.y,d.x)
    const speed = Math.min(input.strafe?2.25:7.5, Math.max(0,input.speed ?? 3),
      target ? Math.min(6*distance,Math.sqrt(2*ACCEL*distance)) : Infinity)
    const rate = speed * Math.max(0,cos(heading-old)) / distance
    vx = d.x * rate
    vy = d.y * rate
    // At running speeds face along the braking arc, with a little lead.
    if (!input.strafe && p.speed>1) {
      const travel = atan2(p.vy,p.vx)
      heading = travel + wrap(heading-travel)*(1-.85*ease((p.speed-1)/2))
    }
  }
  const ax = vx-p.vx, ay = vy-p.vy
  const change = Math.min(1,ACCEL*DT/(Math.hypot(ax,ay)||1))
  p.vx += ax*change
  p.vy += ay*change
  p.x += p.vx*DT
  p.y += p.vy*DT
  p.facing += Math.max(-TURN*DT,Math.min(TURN*DT,wrap(heading-p.facing)))
  const speed = Math.hypot(p.vx,p.vy)
  p.acceleration += ((speed-p.speed)/DT-p.acceleration)*.1
  p.turnRate += (wrap(p.facing-old)/DT-p.turnRate)*.18
  p.speed = speed
  if (p.kick >= 0) {
    p.kick += DT
    if (p.kick >= m.tracks.Kick.duration) p.kick = -1
  }
  gait(m,p,!!input.strafe)
  if (speed < 1.4) p.phase = (p.phase+Math.abs(p.turnRate)*.55*DT*(1-speed/1.4))%1
  p.boots = sampleBoots(m,p)
}

// Like the drill's swept disc, but include height and relative vertical
// travel. A boot can pass over the ball or meet it in the air.
function crossing(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  const c = x*x + y*y + z*z - (RADIUS+.055)**2
  const b = x*dx + y*dy + z*dz
  if (b >= 0) return Infinity
  if (c <= 0) return 0
  const disc = b*b - (dx*dx + dy*dy + dz*dz)*c
  return disc < 0 ? Infinity : c / (-b + Math.sqrt(disc))
}

function ballStep(world: World, before: [Boot,Boot]) {
  const { ball, player } = world
  const p = ball.position
  const next = { position:{...p}, velocity:{...ball.velocity}, spin:{...ball.spin} }
  advance(next,pitch)
  let first = Infinity
  let hit: { side: 'Left'|'Right', velocity: Vec, normal: Vec } | undefined
  for (let i=0;i<2;i++) {
    for (const key of ['toe','heel'] as const) {
      const start = before[i][key], end = player.boots[i][key]
      const x = p.x-start.x, y = p.y-start.y, z = p.z+RADIUS-start.z
      const bx = end.x-start.x, by = end.y-start.y, bz = end.z-start.z
      const dx = next.position.x-p.x-bx, dy = next.position.y-p.y-by, dz = next.position.z-p.z-bz
      const t = crossing(x,y,z,dx,dy,dz)
      if (t > 1 || t >= first) continue
      const length = Math.hypot(x+t*dx,y+t*dy,z+t*dz)
      if (length < 1e-8) continue
      first = t
      hit = { side:i ? 'Right' : 'Left', velocity:{ x:bx/DT, y:by/DT, z:bz/DT },
        normal:{ x:(x+t*dx)/length, y:(y+t*dy)/length, z:(z+t*dz)/length } }
    }
  }
  if (!hit) { world.ball = next; return }
  advance(ball,pitch,first*DT)
  if (impact(ball,hit.velocity,hit.normal)) {
    const v = ball.velocity
    world.touch = { tick:world.tick+first, side:hit.side, position:{...p}, speed:Math.hypot(v.x,v.y,v.z) }
  }
  advance(ball,pitch,(1-first)*DT)
}

// Store the panel rotation in pitch coordinates, so replay does not depend on
// how many render frames happened between two samples.
function roll(world: World) {
  const spin = world.ball.spin
  const rate = Math.hypot(spin.x,spin.y,spin.z)
  if (!rate) return
  const half = rate*DT*.5, scale = sin(half)/rate
  const x = spin.x*scale, y = spin.y*scale, z = spin.z*scale, w = cos(half)
  const [a,b,c,d] = world.orientation
  world.orientation = [
    x*d + w*a + y*c - z*b, y*d + w*b + z*a - x*c,
    z*d + w*c + x*b - y*a, w*d - x*a - y*b - z*c,
  ]
}

export function step(world: World, input: Input, movements: Movements) {
  const before = world.player.boots
  move(movements,world.player,input)
  ballStep(world,before)
  roll(world)
  world.tick++
}
