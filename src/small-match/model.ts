// Metres and seconds. Team 0 attacks +x by default. One tick is a TICK_HZ observation.
import type { Crossing } from './keeper.ts'
import { DT, RADIUS, type Ball } from '../physics/types.ts'
import { TICK_HZ, type Frame, type Player } from '../types.ts'

export const substeps = Math.round(1 / (TICK_HZ * DT))
export type Pitch = Readonly<{ length: number, width: number, goalWidth: number, goalHeight: number }>
export type MarkedPitch = Pitch & Readonly<{
  circle: number, boxDepth: number, boxWidth: number, corner: number, touchlineDistance: number
  goalArea: number, goalAreaWidth: number
}>
export type Direction = 1 | -1
export const field: Pitch = Object.freeze({ length: 32, width: 22, goalWidth: 4, goalHeight: 2 })
export const OFFSET = .4 // single effective boot in front of the pelvis
// Centre-to-centre distance when the front boot first meets a ground ball.
export const contactDistance = RADIUS + .1
export const bootRadius = contactDistance - RADIUS
export const bodyRadius = .32 // horizontal player collision radius, metres
// Shared speed (m/s), planted acceleration (m/s^2) and turn (rad/s) limits.
export const running = Object.freeze({ speed: 6, acceleration: 9, turn: 6 })
// Use the motor braking interval to lead moving targets.
export const approachTime = .25
// Physical limits in metres, radians and seconds. Swing speed is boot speed,
// not outgoing ball speed. A missing profile uses the reference body.
export type Physical = Readonly<{
  speed: number, acceleration: number, turn: number, tapered?: boolean
  swingSpeed: number, passSpeed?: number, shotSpeed?: number, prepare: number, swingAcceleration: number
}>
export const physicalDefaults: Physical = Object.freeze({
  ...running, swingSpeed: 12, prepare: .05, swingAcceleration: 60
})

export type Running = Pick<Physical, 'speed' | 'acceleration'>
export const outfieldRun: Running = Object.freeze({ speed: 8.91, acceleration: running.acceleration })
export const outfield = Object.freeze({ ...physicalDefaults, ...outfieldRun, tapered: true, passSpeed: 16.335, shotSpeed: 19 })

// The flight fraction saturates at the original running pace. A faster
// sprinter can keep accelerating without spending longer off the ground.
export const flightThreshold = (speed: number) => .3 * Math.min(1, Math.max(0, speed - 2) / (running.speed - 2))
export const propulsion = (along: number, speed: number) => 1 - Math.max(0, Math.min(1, along / speed))

export function resolvePhysical(overrides: Partial<Physical>): Physical {
  const body = { ...physicalDefaults, ...overrides }
  for (const [name, value] of Object.entries(body)) {
    const valid = name === 'tapered' ? typeof value === 'boolean'
      : typeof value === 'number' && Number.isFinite(value) && (name === 'prepare' ? value >= 0 : value > 0)
    if (!valid) throw new RangeError(`Invalid physical limit: ${name}`)
  }
  // Preparation is counted in physics steps, including in the forecast.
  body.prepare = Math.round(body.prepare / DT) * DT
  return Object.freeze(body)
}

// Requests, preparation and impact must agree on the limit for the current action.
export function swingLimit(body: Physical, action: Action) {
  if (action === 'shoot') return body.shotSpeed ?? body.swingSpeed
  if (action === 'pass') return body.passSpeed ?? body.swingSpeed
  return body.swingSpeed
}

export const windup = (swing: number, body = physicalDefaults, action: Action = 'carry') =>
  body.prepare + Math.min(swing, swingLimit(body, action)) / body.swingAcceleration
export type Team = Player['team']
export type Point = { x: number, y: number }

// Keep V8's two-argument hypot rounding order without the general argument handling.
function scaledLength(x: number, y: number) {
  const ax = Math.abs(x), ay = Math.abs(y)
  const scale = Math.max(ax, ay)
  if (scale === 0) return 0
  if (!Number.isFinite(scale)) return Math.hypot(x, y)
  const ratio = Math.min(ax, ay) / scale
  return scale * Math.sqrt(1 + ratio * ratio)
}

// Keep browsers on native hypot. Bun also exposes process but rounds hypot(3, 2) differently.
export const length2D = typeof process !== 'undefined' && process.versions?.node &&
  Math.hypot(3, 2) === scaledLength(3, 2) ? scaledLength : Math.hypot

export const distance = (a: Point, b: Point) => length2D(b.x - a.x, b.y - a.y)
export const between = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
export const limit = (value: number, max: number) => Math.max(-max, Math.min(max, value))
export const inside = (p: Point, pitch: Pitch, margin = .8) =>
  ({ x: limit(p.x, pitch.length / 2 - margin), y: limit(p.y, pitch.width / 2 - margin) })

export type Runner = Player & { vx: number, vy: number, physical?: Physical, race?: Running }
export const limits = (p: Pick<Runner, 'physical'>) => p.physical ?? physicalDefaults

// Control is sustained proximity after a touch, never a constraint on the ball.
export const bootHeight = .12, controlSeconds = .2, touchSeconds = .35
export function inControlRange(p: Runner, { position, velocity }: Ball) {
  return position.z < bootHeight && distance(p, position) < .85 &&
    Math.hypot(p.vx - velocity.x, p.vy - velocity.y) < 1.6
}

export function accelerate(p: Pick<Runner, 'vx' | 'vy' | 'physical'>, vx: number, vy: number) {
  const ax = vx - p.vx, ay = vy - p.vy
  const body = limits(p)
  const budget = body.acceleration * DT
  // Well inside a fixed budget the change is unclipped. Keep the
  // additions for rounding and signed zero even when already on pace.
  if (!body.tapered && Math.abs(ax) + Math.abs(ay) < budget / 2) {
    p.vx += ax
    p.vy += ay
    return
  }
  const delta = length2D(ax, ay) || 1
  const along = (ax * p.vx + ay * p.vy) / delta
  const available = body.tapered ? budget * propulsion(along, body.speed) : budget
  const change = Math.min(1, available / delta)
  p.vx += ax * change
  p.vy += ay * change
}

export type Restart = {
  kind: 'kickoff' | 'kick-in' | 'corner' | 'goal-kick' | 'indirect'
  team: Team
  spot: Point
  taker: string
  waiting?: boolean // public whistle withheld, no private player positions
}
export type Action = 'scan' | 'chase' | 'receive' | 'carry' | 'pass' | 'shoot' | 'support' | 'cover' | 'press' | 'hold'
export type Intent = {
  action: Action
  reach?: Crossing
  target: Point // desired body destination
  facing: number // radians, also the requested swing direction
  swing: number // requested boot speed in m/s, zero for a compliant foot
  aim?: Point // desired ball destination for inspection
  chosenAt?: number // decision tick when the current aim was selected
  reason: string
}

// Replay and diagnostics can retain an intent while the motor is still using it.
export const copyIntent = (d: Intent): Intent =>
  ({ ...d, ...(d.reach && { reach: { ...d.reach } }), target: { ...d.target }, aim: d.aim && { ...d.aim } })

export type Sight = {
  tick: number
  self: Runner
  others: Runner[]
  ball: Point & { vx: number, vy: number }
  justTouched: boolean
  holder?: string // protected handling, filtered by the sensor
  heldFor?: number // private time in hands, in seconds
  contactAt?: number // most recent contact felt by this player
  ballHeight?: number
  ownBoot?: Boot
  bootSwing?: number // residual power after cancelling a request
  recovering?: boolean // my last powered swing has not returned to rest
  restrictedPlayer?: string // drill signal or privately estimated restart restriction
  restart?: Restart
}
export type Belief = Omit<Sight, 'others' | 'ball' | 'bootSwing' | 'ownBoot' | 'ballHeight' | 'contactAt'> & {
  gaze?: number // achieved world bearing in radians, only with independent gaze enabled
  others: (Runner & { age: number })[]
  ball?: Sight['ball'] & { age: number } // observation ages in seconds
}
// A restricted restart taker can still screen a lane, but cannot win the ball.
export const canPlay = (view: Belief, p: Runner) => p.id !== view.restrictedPlayer
// Optional timed interception forecast for this observation only.
export type Race = (runner: Runner) => { point: Point, time: number, exitsFirst: boolean }
export type Support = (belief: Belief, race?: Race) => Intent
export type Brain = () => (sight: Sight) => Intent // one independent memory per player

// Return the achieved boot position and swing after resolving body collisions each DT.
export type Boot = Point & { preparationSteps?: number, swing: number, plant: -1 | 0 | 1, phase: number }
export type Motor = () => (players: Runner[], intents: Intent[], pitch?: Pitch) => Boot[]
export type Period = {
  pitch: Pitch | MarkedPitch, homeDirection: Direction, circle: number, opening: Team, offside?: boolean
  players: readonly Runner[], startTick: number, score: [number, number]
  endTick?: number // absolute whistle tick, distinct from a shorter recording limit
}
export type MatchOptions = { seed: number, seconds?: number, brains: [Brain, Brain], motor: Motor, period?: Period }

export type MatchEvent = {
  time: number
  kind: 'touch' | 'strike' | 'control' | 'out' | 'goal' | 'restart' | 'offside' | 'second-touch'
  team: Team
  player?: string
  position: Point
  restart?: Restart['kind']
  handling?: 'catch' | 'parry' | 'torso' | 'throw'
  action?: Action
  decisionTick?: number // request in effect during this contact, even for a passive touch
  speed?: number
}
export type MatchFrame = Frame & {
  score: [number, number]
  players: Runner[]
  intents: Intent[] // same order as players
  boots: Boot[]
  control?: string
  restart?: Restart
}
// Optional sub-frame points for a viewer or analyst. A post cannot be the last player.
export type FrameImpact = { time: number, part: 'bar' | 'post', position: Frame['ball'] }
export type Replay = { seed: number, frames: MatchFrame[], events: MatchEvent[], frameHits?: FrameImpact[] }
export type Simulate = (options: MatchOptions) => Replay
