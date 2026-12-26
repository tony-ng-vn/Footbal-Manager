// Metres and seconds. Team 0 attacks +x by default. One tick is a TICK_HZ observation.
import { DT, RADIUS, type Ball } from '../physics/types.ts'
import { TICK_HZ, type Frame, type Player } from '../types.ts'

export const substeps = Math.round(1 / (TICK_HZ * DT))
export type Pitch = Readonly<{ length: number, width: number, goalWidth: number, goalHeight: number }>
// Optional marked areas for fixtures with regulated restart distances (metres).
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
// Translation (m/s), planted acceleration (m/s^2) and turn (rad/s).
// Both the motor and players' estimates of reach use these upper bounds.
export const running = Object.freeze({ speed: 6, acceleration: 9, turn: 6 })
// Inside braking range the desired velocity closes the remaining gap
// over a quarter second. The same horizon leads a moving target.
export const approachTime = .25
// Minimum planted preparation (s) and change in boot speed (m/s per second).
export const swingLimit = Object.freeze({ prepare: .05, acceleration: 60 })
export const windup = (swing: number) => swingLimit.prepare + swing / swingLimit.acceleration
export type Team = Player['team']
export type Point = { x: number, y: number }
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const limit = (value: number, max: number) => Math.max(-max, Math.min(max, value))
export const inside = (p: Point, pitch: Pitch, margin = .8) =>
  ({ x: limit(p.x, pitch.length / 2 - margin), y: limit(p.y, pitch.width / 2 - margin) })

export type Runner = Player & { vx: number, vy: number }

// Control is sustained proximity after a touch, never a constraint on the ball.
export const bootHeight = .12, controlSeconds = .2, touchSeconds = .35
export function inControlRange(p: Runner, { position, velocity }: Ball) {
  return position.z < bootHeight && distance(p, position) < .85 &&
    Math.hypot(p.vx - velocity.x, p.vy - velocity.y) < 1.6
}

export function accelerate(p: Pick<Runner, 'vx' | 'vy'>, vx: number, vy: number) {
  const ax = vx - p.vx, ay = vy - p.vy
  const change = Math.min(1, running.acceleration * DT / (Math.hypot(ax, ay) || 1))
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
  target: Point // desired body destination
  facing: number // radians, also the requested swing direction
  swing: number // requested boot speed in m/s, zero for a compliant foot
  aim?: Point // desired ball destination for inspection
  chosenAt?: number // decision tick when the current aim was selected
  reason: string
}

// Replay and diagnostics can retain an intent while the motor is still using it.
export const copyIntent = (d: Intent): Intent =>
  ({ ...d, target: { ...d.target }, aim: d.aim && { ...d.aim } })

// A sensor can filter the simultaneous snapshot. A decision sees only its result.
export type Sight = {
  tick: number
  self: Runner
  others: Runner[]
  ball: Point & { vx: number, vy: number }
  justTouched: boolean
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
export type Support = (belief: Belief) => Intent
export type Brain = () => (sight: Sight) => Intent // one independent memory per player

// Motor runs once per DT for all bodies, resolves contact between players and
// returns the actual effective boot point and available swing for each runner.
export type Boot = Point & { preparationSteps?: number, swing: number, plant: -1 | 0 | 1, phase: number }
export type Motor = () => (players: Runner[], intents: Intent[], pitch?: Pitch) => Boot[]
// A period starts from a legal formation. Pausing a live game never starts a period.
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
