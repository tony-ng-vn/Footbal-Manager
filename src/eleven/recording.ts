import { TICK_HZ, type Player } from '../types.ts'
import type { Action, Belief, Boot, FrameImpact, MatchEvent, MatchFrame, Runner } from '../small-match/model.ts'
import { match, type Command, type Fixture, type HalfEnd } from './match.ts'

// The stream is authoritative. Float32 poses are only a display copy. Keep
// exact events and the final frame for cross-runtime comparisons. Decisions
// at 5 Hz include the age of each individual track, even after occlusion.
export const traceStep = 4
// Keep the achieved line of sight at the same 20 Hz rate as the body.
// The rig alone interpolates it. Zero is a valid world bearing in radians.
const bearing = 10, body = bearing + 1, header = 6, mind = 13
const readBearing = (value: number) => Number.isNaN(value) ? undefined : value
const absent = 255
const actions: Action[] = ['scan','chase','receive','carry','pass','shoot','support','cover','press','hold']
type Identity = Pick<Player, 'id' | 'number' | 'team' | 'keeper'>
export type Packet = {
  first: number, count: number, roster?: Identity[]
  poses: Float32Array, decisions: Float32Array, ages: Uint8Array, reasons: string[]
  events: MatchEvent[], hits: FrameImpact[], changes: Command[], halfEnd?: HalfEnd, final?: MatchFrame
}

export function* record(config: Fixture, size = 10 * TICK_HZ): Generator<Packet> {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Invalid recording size.')
  const last = config.halfSeconds * 2 * TICK_HZ
  const roster = config.teams.flatMap(t => t.plan.roles)
  const n = roster.length, stride = header + n * body
  const identities = new Map<string, number>()
  const eyes = new Map<string, Belief>()
  // One generator, one set of live minds, coaches, motor and referee for the
  // entire recording. A transfer boundary cannot advance or reset them.
  const game = match(config, { observe(view) {
    eyes.set(view.self.id, view)
  } })
  for (let first = 0; first <= last; first += size) {
    const count = Math.min(size, last - first + 1)
    const traces = Math.ceil((first + count) / traceStep) - Math.ceil(first / traceStep)
    const poses = new Float32Array(stride * count)
    const decisions = new Float32Array(traces * n * mind)
    const ages = new Uint8Array(traces * n * n).fill(absent)
    const packet: Packet = { first, count, poses, decisions, ages, reasons: [], events: [], hits: [], changes: [] }
    const reasons = new Map<string, number>()
    for (let k = 0; k < count; k++) {
      const sample = game.next()
      if (sample.done) throw new Error('The simulation ended before full time.')
      const { frame, period, events, frameHits, changes } = sample.value
      const { tick, players, boots, ball, score } = frame
      if (tick !== first + k || players.length !== n) throw new Error('Unexpected tick or roster.')
      if (!tick) packet.roster = players.map(({ id, number, team, keeper }, i) => {
        identities.set(id, i)
        return { id, number, team, keeper }
      })
      packet.events.push(...events)
      if (sample.value.halfEnd) packet.halfEnd = sample.value.halfEnd
      if (frameHits) packet.hits.push(...frameHits)
      packet.changes.push(...changes)
      let b = stride * k
      poses[b++] = ball.x
      poses[b++] = ball.y
      poses[b++] = ball.z
      poses[b++] = score[0]
      poses[b++] = score[1]
      poses[b++] = period
      for (let i = 0; i < n; i++) {
        const p = players[i], boot = boots[i]
        poses[b++] = p.x
        poses[b++] = p.y
        poses[b++] = p.facing
        poses[b++] = p.vx
        poses[b++] = p.vy
        poses[b++] = boot.x
        poses[b++] = boot.y
        poses[b++] = boot.phase
        poses[b++] = boot.plant
        poses[b++] = boot.swing
        const view = eyes.get(p.id)!
        if (view.tick !== tick || identities.get(p.id) !== i) throw new Error('Decision order changed.')
        poses[b++] = view.gaze ?? NaN
        if (tick % traceStep) continue
        const plan = frame.intents[i]
        const row = Math.floor(k / traceStep) * n + i
        let code = reasons.get(plan.reason)
        if (code === undefined) {
          code = packet.reasons.push(plan.reason) - 1
          reasons.set(plan.reason, code)
        }
        decisions.set([actions.indexOf(plan.action), code, plan.target.x, plan.target.y, plan.facing,
          plan.swing, plan.aim?.x ?? NaN, plan.aim?.y ?? NaN, view.ball?.age ?? -1,
          view.ball?.x ?? NaN, view.ball?.y ?? NaN, view.ball?.vx ?? NaN, view.ball?.vy ?? NaN], row * mind)
        for (const q of view.others)
          ages[row * n + identities.get(q.id)!] = Math.round(q.age * TICK_HZ)
      }
      if (tick === last) packet.final = frame
    }
    yield packet
  }
}

export type Picture = {
  beliefs: Pick<Belief, 'self' | 'gaze' | 'ball'>[]
  tick: number, players: Runner[], boots: Boot[], ball: MatchFrame['ball'], score: [number, number], period: number
}

export class Archive {
  readonly events: MatchEvent[] = []
  readonly hits: FrameImpact[] = []
  readonly changes: Command[] = []
  readonly packets: Packet[] = []
  roster: Identity[] = []
  end = -1
  bytes = 0
  final?: MatchFrame
  halfEnd?: HalfEnd

  append(data: Packet) {
    if (data.first !== this.end + 1 || this.final || data.count < 1)
      throw new Error('Missing or out-of-order match recording.')
    if (data.roster) this.roster = data.roster
    if (data.halfEnd) this.halfEnd = data.halfEnd
    this.packets.push(data)
    this.events.push(...data.events)
    this.hits.push(...data.hits)
    this.changes.push(...data.changes)
    this.end += data.count
    this.bytes += data.poses.byteLength + data.decisions.byteLength + data.ages.byteLength
    this.final = data.final
  }

  private packet(tick: number) {
    if (!Number.isInteger(tick) || tick < 0 || tick > this.end) throw new RangeError('Tick outside recording.')
    return this.packets[Math.floor(tick / this.packets[0].count)]
  }

  frame(tick: number): Picture {
    const { poses: a, first } = this.packet(tick)
    let i = (tick - first) * (header + this.roster.length * body)
    const ball = { x: a[i++], y: a[i++], z: a[i++] }
    const score: [number, number] = [a[i++], a[i++]]
    const period = a[i++]
    const boots: Boot[] = []
    const beliefs: Picture['beliefs'] = []
    const players = this.roster.map((id, index) => {
      const x = a[i++], y = a[i++], facing = a[i++], vx = a[i++], vy = a[i++]
      boots.push({ x: a[i++], y: a[i++], phase: a[i++], plant: a[i++] as Boot['plant'], swing: a[i++] })
      const self = { ...id, x, y, facing, vx, vy, speed: Math.hypot(vx, vy) }
      const eyes: Picture['beliefs'][number] = { self, gaze: readBearing(a[i++]) }
      if (id.keeper) {
        // Gate the ready stance on this keeper's recorded sighting only.
        // No interpolation through occlusion, a chunk boundary or half-time.
        const trace = this.trace(tick, index)
        if (trace.ball && trace.period === period) {
          eyes.ball = { ...trace.ball, age: trace.ball.age + (tick - trace.tick) / TICK_HZ }
        }
      }
      beliefs.push(eyes)
      return self
    })
    return { tick, players, ball, boots, score, period, beliefs }
  }

  private trace(at: number, index: number) {
    const tick = Math.floor(at / traceStep) * traceStep
    const packet = this.packet(tick)
    const { first, decisions: a, poses } = packet
    const n = this.roster.length
    if (!this.roster[index]) throw new RangeError('Unknown player.')
    const row = Math.floor((tick - first) / traceStep) * n + index
    const i = row * mind
    const pose = (tick - first) * (header + n * body)
    const ball = a[i+8] < 0 ? undefined : { age: a[i+8], x: a[i+9], y: a[i+10], vx: a[i+11], vy: a[i+12] }
    return { tick, row, i, packet, pose, period: poses[pose + header - 1], ball }
  }

  inspect(at: number, index: number) {
    const { tick, row, i, packet, pose, ball } = this.trace(at, index)
    const { decisions: a, reasons, ages, poses } = packet
    const n = this.roster.length
    const tracks = this.roster.flatMap((p, j) => {
      const age = ages[row * n + j]
      return age === absent ? [] : [{ ...p, age: age / TICK_HZ }]
    })
    const gaze = readBearing(poses[pose + header + index * body + bearing])
    return { tick, tracks, gaze, action: actions[a[i]], reason: reasons[a[i+1]],
      target: { x: a[i+2], y: a[i+3] }, facing: a[i+4], swing: a[i+5],
      aim: Number.isNaN(a[i+6]) ? undefined : { x: a[i+6], y: a[i+7] },
      ball }
  }
}
