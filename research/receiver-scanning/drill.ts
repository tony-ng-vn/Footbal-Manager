import { TICK_HZ } from '../../src/types.ts'
import { DT, type Ball } from '../../src/physics/types.ts'
import { OFFSET } from '../../src/possession.ts'
import { rng } from '../../src/random.ts'
import { motor } from '../../src/small-match/movement.ts'
import { stepBall } from '../../src/small-match/rules/contact.ts'
import type { Boot, Intent, Point, Runner } from '../../src/small-match/model.ts'
import { bearing, capture, complete, gap, glance, memory, normal, wrap, type Lens, type Look, type Mind } from './perception.ts'
import { marker, pass, receive, shift, type Press, type Response } from './players.ts'
import type { Attention } from './attention.ts'

export type Panel = 'standard' | 'cut' | 'follow' | 'fast' | 'slowGaze' | 'sprint'
export const decisionTicks = 4
const substeps = Math.round(1 / (TICK_HZ * DT))
const hz = TICK_HZ * substeps

function runner(n: number, p: Point, facing: number): Runner {
  return { id: String(n), number: n, team: n === 3 ? 1 : 0, keeper: false, ...p, facing, vx: 0, vy: 0 }
}

export function opening(seed: number, panel: Panel = 'standard') {
  const random = rng(seed)
  const y = 8 * random() - 4
  const distance = panel === 'fast' ? 6 + random() * 3 : 9 + random() * 5
  const receiver = runner(7, { x: 4, y }, Math.PI)
  const spot = { x: receiver.x - distance, y }
  const direction = bearing(spot, { x: receiver.x, y: y + (random() * 2 - 1) * 1.25 })
  const passer = runner(8, shift(spot, direction, -1.05 - random() * 1.8), direction)
  const power = (panel === 'fast' ? 10 : 8) + 2 * random()
  const side = random() < .5 ? -1 : 1
  const defender = runner(3, { x: receiver.x - 1.5 + 5 * random(), y: y + side * (1.7 + 4 * random()) }, Math.PI)
  defender.facing = bearing(defender, spot)
  const press: Press = { style: panel === 'cut' || panel === 'follow' ? panel : 'close',
    delay: Math.floor(random() * 7), space: .9 + 2.1 * random(), shade: 2 * random() - .6 }
  const ball: Ball = { position: { ...spot, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 } }
  const lens: Lens = panel === 'slowGaze' ? { ...normal, rate: normal.rate * .7 } : normal
  return { receiver, passer, defender, power, direction, ball, press, lens, pace: panel === 'sprint' ? 6 : 2 }
}

export type Start = ReturnType<typeof opening> & { approach?: number }
type Frame = { tick: number, players: Runner[], ball: Point, boots: Point[], mind: Mind, look: Look, intent: Intent }
type Event = { time: number, who: number, kind: 'touch' | 'strike' | 'control' | 'out', speed?: number }
export type Contact = Pick<typeof import('../../src/small-match/ankle.ts'), 'recover' | 'yieldToBall'> & {
  beforeKick: boolean
}
type Options = { record?: boolean | { throughTick: number }, plan?: typeof receive, response?: Response, forgetDefender?: boolean,
  centralRival?: boolean, retainFor?: number, contact?: Contact }
export type Scan = { at: number, side: Look, back: number | null, blind: number }
const point = ({ x, y }: Point) => ({ x, y })

function checkedTick(tick: number) {
  if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError('Expected a nonnegative whole observation tick')
  return tick
}

// Limiting the recording never shortens a scored play.
export function play(start: Start, attention: Attention, options: Options = {}) {
  return simulate(start, attention, options)
}

// An opening can establish scan onset, but neither the return nor the final result.
export function observeOpening(start: Start, attention: Attention, throughTick: number, options: Omit<Options, 'record'> = {}) {
  const { frames, outcome } = simulate(start, attention, { ...options, record: true }, checkedTick(throughTick))
  return { frames, onsets: outcome.scans.map(({ at, side }) => ({ at, side })) }
}

function simulate(start: Start, attention: Attention, options: Options, throughTick?: number) {
  const { lens, direction, power } = start
  const hold = options.retainFor ?? .6
  const limit = Math.round((4.5 + (hold - .6)) * TICK_HZ)
  const { record } = options
  const lastFrame = record === true ? limit : record ? checkedTick(record.throughTick) : -1
  const passer = { ...start.passer }, self = { ...start.receiver }, defender = { ...start.defender }
  const players = [passer, self, defender]
  const home = point(self)
  let ball = start.ball // stepBall returns a new state. It never mutates the opening.
  const move = motor(), defend = marker(start.press), remember = memory(lens.delayTicks, options.forgetDefender)
  let boots: Boot[] = players.map(p => ({ ...shift(p, p.facing, OFFSET), swing: 0, plant: -1, phase: 0 }))
  const spent = new Set<number>()
  const { contact } = options
  const ankles = contact ? new Map<number, Point>() : undefined
  const events: Event[] = [], frames: Frame[] = []
  let gaze = self.facing, look: Look = 0
  let kick: number | null = null, touch: number | null = null, rival: number | null = null
  let control: number | null = null, defenderControl: number | null = null
  let firstSpeed: number | null = null, firstGap: number | null = null
  let last = -1, stable = 0, secured = false, out = false, disrupted = false
  const scans: Scan[] = []
  let away: Scan | undefined
  let blindFrames = 0, preFrames = 0, knew = false
  let end = 0
  for (let tick = 0; tick <= limit; tick++) {
    const path = { ...point(ball.position), vx: ball.velocity.x, vy: ball.velocity.y }
    let mind: Mind
    let ballVisible = true
    if (attention.complete) mind = complete(self, gaze, path, passer, defender)
    else {
      const image = capture({ self, passer, defender, ball: path }, gaze, lens)
      ballVisible = !!image.ball
      if (options.centralRival && image.defender?.zone === 'edge') delete image.defender
      mind = remember(tick, image)
    }
    const terminal = tick === limit || out || defenderControl !== null ||
      (control !== null && end >= control + hold - 1e-8)
    // Record achieved looks before changing the command. This is a one-way
    // measurement. Only the scorer can see the actual ball bearing.
    if (touch === null && rival === null && !terminal) {
      const angle = wrap(gaze - bearing(self, path))
      preFrames++
      if (!ballVisible) blindFrames++
      if (mind.defender) knew = true
      if (!away && look && Math.abs(angle) >= Math.PI / 3 - 1e-8) {
        away = { at: tick / TICK_HZ, side: angle > 0 ? 1 : -1, back: null, blind: 0 }
        scans.push(away)
      }
      if (away && Math.abs(angle) > lens.edge) away.blind++
      if (away && Math.abs(angle) <= lens.focus) {
        away.back = tick / TICK_HZ
        away = undefined
      }
    }
    // Own boot contact is tactile. After it all players track the ball.
    if (touch !== null) look = 0
    else if (!terminal && tick % decisionTicks === 0) look = attention.decide(mind, tick / decisionTicks)
    const intent = (options.plan ?? receive)(mind, home, touch !== null, options.response ?? {})
    if (tick <= lastFrame) frames.push({ tick, players: players.map(p => ({ ...p })), ball: point(path),
      boots: boots.map(point), mind, look, intent })
    // The last requested tick still measures the achieved gaze and takes a decision.
    if (terminal || tick === throughTick) break
    const centre = mind.ball ? bearing(self, mind.ball) : self.facing
    const intents = [pass(passer, direction, power, kick !== null, start.pace, start.approach), intent,
      defend(tick, defender, self, passer, path)]
    for (let i = 0; i < substeps; i++) {
      const step = tick * substeps + i
      const previous = boots
      boots = move(players, intents)
      if (contact && ankles?.size) contact.recover(ankles, boots, ball, previous)
      const feet = { start: previous, end: boots, spent, ankles }
      const result = stepBall(ball, players, intents, feet, last === 2 ? 1 : 0)
      ball = result.ball
      end = (step + 1) / hz
      for (const hit of result.contacts) {
        const time = (step + hit.fraction) / hz
        if (hit.index !== last) stable = 0
        last = hit.index
        if (control !== null && last !== 1) disrupted = true
        if (last === 0 && hit.kind === 'strike') kick ??= time
        if (last === 1 && touch === null) { touch = time; firstSpeed = hit.speed }
        if (last === 2) rival ??= time
        events.push({ time, who: players[last].number, kind: hit.kind, speed: hit.speed })
      }
      if (result.exit) {
        out = true
        events.push({ time: (step + result.exit.fraction) / hz, who: players[last]?.number ?? 0, kind: 'out' })
        break
      }
      if (contact && ankles && (last >= 0 || contact.beforeKick)) contact.yieldToBall(ankles, boots, ball)
      if (touch !== null && firstGap === null && end >= touch + .2) firstGap = gap(self, ball.position)
      if (last < 1) continue
      // Same sustained control diagnostic as small-match/engine.ts.
      const p = players[last]
      const close = ball.position.z < .12 && gap(p, ball.position) < .85 &&
        Math.hypot(p.vx - ball.velocity.x, p.vy - ball.velocity.y) < 1.6
      stable = close ? stable + 1 : 0
      if (stable === Math.round(.2 * hz) + 1) {
        events.push({ time: end, who: p.number, kind: 'control' })
        if (last === 1) control ??= end
        else defenderControl ??= end
      }
      if (control !== null && end >= control + hold - 1e-8) {
        secured = last === 1 && stable > .2 * hz && !disrupted
        break
      }
    }
    gaze = glance(gaze, self.facing, look, lens, centre)
  }
  const received = kick !== null && control !== null && touch !== null && touch >= kick && control - touch <= 1
  const outcome = {
    kick, touch, rival, control, defenderControl, firstSpeed, firstGap, out, end,
    received, retained: received && secured, clean: received && (rival === null || rival > control!),
    intercepted: rival !== null && (touch === null || rival < touch),
    scans, blindFrames, preFrames, knew,
  }
  return { outcome, frames, events }
}
export type Outcome = ReturnType<typeof play>['outcome']
