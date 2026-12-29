import { advance } from './physics/motion.ts'
import { bootCrossing, impact, passive } from './physics/strike.ts'
import { magnitude, presets } from './physics/shot.ts'
import { copyBall, dryPitch, DT, stationary, type Ball, type Vec } from './physics/types.ts'
import { rng } from './random.ts'
import { TICK_HZ, type Frame, type Scenario } from './types.ts'
import { OFFSET, accelerate, bootHeight, bodyRadius, contactDistance, controlSeconds, distance, inControlRange,
  limit, running, substeps, touchSeconds, type Point, type Runner } from './small-match/model.ts'

export { OFFSET }
export const possession: Scenario = {
  id: 'possession', name: '2v1', viewWidth: 30,
  description: 'Move the defender and replay the same start. A touch alone doesn’t guarantee control.'
}

export type World = { players: Runner[], ball: Ball }
export type Observation = { self: Runner, others: Runner[], position: Point, velocity: Point, justTouched: boolean }
// One second to reconsider the approach at 100 ms intervals. A callback may
// record its sightings, but sees no future state, runner commitment or clock.
export const decisionTicks = Object.freeze(Array.from({ length: 11 }, (_, i) => i * 2))
type Approach = {
  passerId: string, waitTicks: number, runnerId?: string, runTicks?: number
  shouldStart?: (seen: Observation) => boolean
}
type Intent = { target: Point, facing: number } & (
  { action: 'offer' | 'pass' | 'collect' | 'meet' | 'screen' | 'settle' | 'hold' }
  | { action: 'run', vx: number, vy: number }
)
type Decision = { seen: Observation, intent: Intent }
type Touch = { time: number, player: string, action: 'pass' | 'cushion', position: Point,
  foot: Point, before: number, after: number }
export type Sample = {
  frame: Frame, ball: Ball, decisions: Decision[], touches: Touch[], control?: string
}

const DIAMETER = 2 * bodyRadius
const REACH = OFFSET + contactDistance
const { speed: MAX_SPEED, acceleration: ACCEL, turn: TURN } = running
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const shift = (p: Point, facing: number, d: number) =>
  ({ x: p.x + Math.cos(facing) * d, y: p.y + Math.sin(facing) * d })

export function startingWorld(seed: number, defenderY = 8): World {
  const random = rng(seed)
  const player = (team: 0 | 1, number: number, x: number, y: number, facing: number): Runner =>
    ({ id: (team ? 'away-' : 'home-') + number, number, team, keeper: false, x, y, facing, vx: 0, vy: 0 })
  const ball = stationary({ x: -7, y: 0 })
  const mate = player(0, 7, 7 + 2 * random(), 3 * random() - 1.5, Math.PI)
  const facing = angle(ball.position, mate)
  const start = shift(ball.position, facing, -3.5)
  return { ball, players: [
    player(0, 8, start.x, start.y, facing), mate,
    player(1, 3, 2 * random() - 1, defenderY, Math.PI),
  ] }
}

function otherPlayers(world: World, self: Runner) {
  return world.players.filter(p => p !== self)
}

// Everyone observes the same instant, before anyone moves. For now sightings
// are exact and held for one decision tick. Only one's own recent touch is sensed.
function sight({ position, velocity }: Ball, self: Runner, others: Runner[], justTouched: boolean): Observation {
  return { self, justTouched, others,
    position: { x: position.x, y: position.y }, velocity: { x: velocity.x, y: velocity.y } }
}

export function observe(world: World, p: Runner, justTouched: boolean): Observation {
  return sight(world.ball, { ...p }, otherPlayers(world, p).map(q => ({ ...q })), justTouched)
}

function decide({ self, others, position: ball, velocity, justTouched }: Observation): Intent {
  const mate = others.find(p => p.team === self.team)
  const speed = Math.hypot(velocity.x, velocity.y)
  const bearing = angle(self, ball)
  const wait: Intent = { action: 'offer', target: { x: self.x, y: self.y }, facing: bearing }
  if (justTouched && distance(self, ball) < .95) return { ...wait, action: 'settle', facing: self.facing }
  if (speed > 1) {
    // Project the runner onto the current line of travel, leaving room to
    // receive facing the incoming ball. A moving opponent solves the same task.
    const along = ((self.x - ball.x) * velocity.x + (self.y - ball.y) * velocity.y) / speed
    if (along < 0) return { ...wait, action: 'hold' }
    const course = Math.atan2(velocity.y, velocity.x)
    // Look up to one second ahead, allowing for rough turf deceleration.
    const ahead = Math.min(along, speed, speed * speed / (2 * 1.5))
    return { action: 'meet', target: shift(ball, course, Math.max(REACH, ahead)), facing: course + Math.PI }
  }
  if (mate && distance(mate, ball) < distance(self, ball)) return wait
  const rivals = others.filter(p => p.team !== self.team).sort((a, b) => distance(a, ball) - distance(b, ball))
  if (rivals[1] && distance(rivals[0], ball) < distance(self, ball)) {
    const line = angle(ball, rivals[1])
    const along = (self.x - ball.x) * Math.cos(line) + (self.y - ball.y) * Math.sin(line)
    return { action: 'screen', target: shift(ball, line, Math.max(0, Math.min(along, distance(ball, rivals[1])))),
      facing: line + Math.PI }
  }
  const aim = mate ? angle(ball, mate) : bearing
  const pass = mate && Math.abs(wrap(aim - bearing)) < .35
  return { action: pass ? 'pass' : 'collect', target: shift(ball, bearing, -.5), facing: pass ? aim : bearing }
}

function movementRate(dx: number, dy: number, run: boolean) {
  const rate = run ? 1 : 4
  // Twice the sum of magnitudes leaves rounding room. If even this
  // distance fits both limits, the exact norm cannot reduce the rate.
  const bound = 2 * (Math.abs(dx) + Math.abs(dy))
  if (bound * rate < MAX_SPEED && (run || bound * rate * rate < 2 * ACCEL)) return rate
  const d = Math.hypot(dx, dy)
  return d ? Math.min(MAX_SPEED / d, run ? rate : Math.min(rate, Math.sqrt(2 * ACCEL / d))) : 0
}

function move(p: Runner, intent: Intent) {
  // Continue a prior run at its requested velocity. Otherwise brake to
  // arrive at a destination. Speed, acceleration and turn limits are shared.
  const dx = intent.action === 'run' ? intent.vx : intent.target.x - p.x
  const dy = intent.action === 'run' ? intent.vy : intent.target.y - p.y
  const rate = movementRate(dx, dy, intent.action === 'run')
  accelerate(p, dx * rate, dy * rate)
  p.x += p.vx * DT
  p.y += p.vy * DT
  p.facing += limit(wrap(intent.facing - p.facing), TURN * DT)
}

// Equal-mass body discs share the closing velocity. Keep the tangential
// motion so runners can slide past each other while chasing a deflection.
function separate(a: Runner, b: Runner) {
  if (Math.abs(a.x - b.x) >= DIAMETER || Math.abs(a.y - b.y) >= DIAMETER) return
  const d = distance(a, b)
  if (d >= DIAMETER) return
  const nx = d ? (b.x - a.x) / d : 1, ny = d ? (b.y - a.y) / d : 0
  const overlap = (DIAMETER - d) / 2
  const closing = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny) / 2
  a.x -= nx * overlap
  a.y -= ny * overlap
  b.x += nx * overlap
  b.y += ny * overlap
  a.vx -= nx * closing
  a.vy -= ny * closing
  b.vx += nx * closing
  b.vy += ny * closing
}

type Sweep = { boots: Point[], spare?: Ball }

function copyVector(to: Vec, from: Vec) {
  to.x = from.x
  to.y = from.y
  to.z = from.z
}

function step(world: World, decisions: Decision[], sweep: Sweep, time: number): Touch | undefined {
  const { ball, players } = world
  const { boots, spare } = sweep
  const next = spare ?? copyBall(ball)
  if (spare) {
    copyVector(spare.position, ball.position)
    copyVector(spare.velocity, ball.velocity)
    copyVector(spare.spin, ball.spin)
  }
  advance(next, dryPitch)
  for (let i = 0; i < players.length; i++) move(players[i], decisions[i].intent)
  for (let i = 0; i < players.length; i++) {
    for (let j = 0; j < i; j++) separate(players[i], players[j])
  }
  let first = Infinity
  let hit
  for (let i = 0; i < players.length; i++) {
    const p = players[i]
    const intent = decisions[i].intent
    const foot = boots[i]
    const end = shift(p, p.facing, OFFSET)
    boots[i] = end // Next substep begins at this same endpoint.
    const dx = end.x - foot.x, dy = end.y - foot.y
    const u = bootCrossing(contactDistance, ball.position.x - foot.x, ball.position.y - foot.y,
      next.position.x - ball.position.x - dx, next.position.y - ball.position.y - dy)
    if (u > 1 || u >= first || ball.position.z > bootHeight) continue
    first = u
    hit = { p, intent, dx, dy, foot: { x: foot.x + u*dx, y: foot.y + u*dy } }
  }
  if (!hit) {
    // Only recycle balls created for this sweep. A start can share vectors
    // between fields, so the first free step needs two independent copies.
    sweep.spare = spare ? ball : copyBall(ball)
    world.ball = next
    return
  }
  const { p, intent, foot, dx, dy } = hit
  advance(ball, dryPitch, first * DT)
  const position = { x: ball.position.x, y: ball.position.y }
  const direction = angle(foot, position)
  const normal = { x: Math.cos(direction), y: Math.sin(direction), z: 0 }
  const pass = intent.action === 'pass' && Math.abs(wrap(p.facing - intent.facing)) < .2
    && Math.abs(wrap(direction - p.facing)) < .6
  const velocity = pass
    ? { ...shift({ x: 0, y: 0 }, p.facing, presets['Ground pass'].speed), z: 0 }
    : { x: dx / DT, y: dy / DT, z: 0 }
  const before = magnitude(ball.velocity)
  // A compliant boot absorbs more normal speed and grips less than a strike.
  const touched = pass ? impact(ball, velocity, normal) : impact(ball, velocity, normal, passive.rebound, passive.friction)
  const after = magnitude(ball.velocity)
  advance(ball, dryPitch, (1 - first) * DT)
  if (touched) {
    // Impact replaces velocity and spin. Do not revive fields from the old vectors.
    sweep.spare = undefined
    return { time: time + first * DT, player: p.id, action: pass ? 'pass' : 'cushion',
      position, foot, before, after }
  }
}

// Record a short trial for the same random-access player used by Match Lab.
// Control is an observation after sustained proximity, never a constraint.
// An optional last tick includes its decisions unless the trial ends earlier.
export function recordPossession(start: World, approach?: Approach, throughTick?: number): Sample[] {
  if (throughTick !== undefined && (!Number.isSafeInteger(throughTick) || throughTick < 0)) {
    throw new RangeError('Expected a nonnegative whole recording tick')
  }
  const samples: Sample[] = []
  simulate(start, approach, { samples, throughTick })
  return samples
}

// Headless comparisons need only the final sample. Recording a replay just
// adds snapshots to this same simulation.
export function finishPossession(start: World, approach?: Approach, samples?: Sample[]): Sample {
  return simulate(start, approach, { samples })
}

type Branches = { ticks: readonly number[], views: Observation[], ends: Sample[] }
type Snapshot = {
  tick: number, world: World, touches: Touch[], lastContact?: Touch, settledSince?: number
}

// Offline counterfactuals only. The last start supplies the common prefix.
// Earlier starts branch before anyone moves. A terminal tick has no new choice.
export function compareApproaches(start: World, options: Omit<Approach, 'waitTicks' | 'shouldStart'>,
    ticks: readonly number[] = decisionTicks) {
  if (!ticks.length || ticks.some((t, i) => !Number.isInteger(t) || t < 0 || (i > 0 && t <= ticks[i-1]))) {
    throw new RangeError('Expected increasing, nonnegative approach ticks')
  }
  const { passerId, runnerId, runTicks } = options
  const views: Observation[] = [], ends: Sample[] = []
  const last = simulate(start, { passerId, runnerId, runTicks, waitTicks: ticks.at(-1)! }, { branches: { ticks, views, ends } })
  if (views.length === ticks.length) ends.push(last)
  return { views, ends }
}

type Recording = { samples?: Sample[], throughTick?: number, branches?: Branches, from?: Snapshot }

function simulate(start: World, approach: Approach | undefined, { samples, throughTick, branches, from }: Recording): Sample {
  if (approach && (!Number.isInteger(approach.waitTicks) || approach.waitTicks < 0 ||
    !start.players.some(p => p.id === approach.passerId))) {
    throw new RangeError('Expected a known passer and a nonnegative whole number of wait ticks')
  }
  const shouldStart = approach?.shouldStart
  if (shouldStart && approach.waitTicks !== 0) {
    throw new RangeError('Use zero fixed delay when reconsidering the approach')
  }
  let holding = !!shouldStart
  const runTicks = approach?.runTicks ?? 0
  const runner = approach?.runnerId === undefined ? undefined : start.players.find(p => p.id === approach.runnerId)
  if (!Number.isInteger(runTicks) || runTicks < 0 ||
    (runTicks > 0 && (!runner || runner.id === approach?.passerId))) {
    throw new RangeError('Expected a separate runner and a nonnegative whole number of run ticks')
  }
  const world = from?.world ?? structuredClone(start)
  if (!from) world.players.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  // At a tick boundary every boot is exactly at its runner's last endpoint.
  const boots = world.players.map(p => shift(p, p.facing, OFFSET))
  // Runners move in place and keep their order for this trial. Only
  // unrecorded decisions can borrow these lists, never a retained snapshot.
  const others = samples ? undefined : world.players.map(p => otherPlayers(world, p))
  const touches: Touch[] = from?.touches ?? []
  const sweep: Sweep = { boots }
  let lastContact = from?.lastContact
  let settledSince = from?.settledSince
  for (let tick = from?.tick ?? 0; ; tick++) {
    const control = settledSince !== undefined && tick / TICK_HZ - settledSince >= controlSeconds ? lastContact?.player : undefined
    const done = control !== undefined || tick === 6 * TICK_HZ
    const branch = branches && approach && !done && tick === branches.ticks[branches.views.length]
    const decisions = world.players.map((p, i) => {
      const last = lastContact
      const justTouched = last?.player === p.id && tick / TICK_HZ - last.time < touchSeconds
      const seen = others && !done && !branch
        ? sight(world.ball, p, others[i], justTouched)
        : observe(world, p, justTouched)
      // Initial commitments affect intent only. Both clocks start together,
      // and normal acceleration, turning and contacts still apply.
      let intent: Intent
      const { x, y, facing } = seen.self
      // Starting ends deliberation for good. If no slot is accepted, stay
      // on hold until the trial ends. Keep the recorded sighting independent.
      if (holding && shouldStart && p.id === approach?.passerId && !done && decisionTicks.includes(tick)) {
        holding = !shouldStart(structuredClone(seen))
      }
      if (approach && p.id === approach.passerId && (holding || tick < approach.waitTicks)) {
        intent = { action: 'hold', target: { x, y }, facing: angle(seen.self, seen.position) }
      } else if (runner && p.id === runner.id && tick < runTicks) {
        const { vx, vy } = runner
        intent = { action: 'run', target: { x: x + vx / TICK_HZ, y: y + vy / TICK_HZ }, facing, vx, vy }
      } else {
        intent = decide(seen)
      }
      return { seen, intent }
    })
    if (branch) {
      branches.views.push(decisions.find(d => d.seen.self.id === approach.passerId)!.seen)
      if (branches.views.length < branches.ticks.length) {
        // Continue from this instant but keep the original runner commitment after collisions.
        const next = { players: world.players.map(p => ({ ...p })), ball: copyBall(world.ball) }
        const history = touches.length ? structuredClone(touches) : []
        branches.ends.push(simulate(start, { ...approach, waitTicks: tick }, {
          from: { tick, world: next, touches: history, lastContact, settledSince }
        }))
      }
    }
    if (samples || done) {
      const frame = { tick, ball: { ...world.ball.position },
        players: world.players.map(({ vx, vy, ...p }) => ({ ...p, speed: Math.hypot(vx, vy) })) }
      const sample = { frame, decisions, ball: copyBall(world.ball), touches: [...touches], control }
      samples?.push(sample)
      if (done || tick === throughTick) return sample
    }
    for (let s = 0; s < substeps; s++) {
      const contact = step(world, decisions, sweep, tick / TICK_HZ + s * DT)
      if (contact) {
        if (contact.player !== lastContact?.player) settledSince = undefined
        // Group sustained contact in the log only. Every impulse still acts.
        if (!lastContact || lastContact.player !== contact.player || lastContact.action !== contact.action ||
          contact.time - lastContact.time > .1) touches.push(contact)
        lastContact = contact
      }
      const last = world.players.find(p => p.id === lastContact?.player)
      if (last && inControlRange(last, world.ball)) settledSince ??= tick / TICK_HZ + (s + 1) * DT
      else settledSince = undefined
    }
  }
}
