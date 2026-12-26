import { TICK_HZ, type Player } from '../types.ts'
import { substeps } from '../small-match/engine.ts'
import type { Action, Belief, Boot, FrameImpact, MatchEvent, MatchFrame, Runner } from '../small-match/model.ts'
import { match, type Command, type Fixture, type HalfEnd } from './match.ts'

// The stream is authoritative. Float32 poses are only a display copy. Keep
// exact events and the final frame for cross-runtime comparisons. Decisions
// include the age of each track at 5 Hz and at key actions between samples.
export const traceStep = 4
// Keep the achieved line of sight at the same 20 Hz rate as the body.
// The rig alone interpolates it. Zero is a valid world bearing in radians.
const bearing = 8, body = bearing + 1, header = 6
// One swing offset per tick, then three masks per 32 consecutive boots
// (plant magnitude, plant sign, swing present). Groups can span ticks.
const bootMasks = (count: number, sample: number) => count + 3 * Math.floor(sample / 32)
const kick = 4, sight = 5
const poseStride = (n: number) => header + n * body
const readBearing = (value: number) => Number.isNaN(value) ? undefined : value
const absent = 255
const actions: Action[] = ['scan','chase','receive','carry','pass','shoot','support','cover','press','hold']

// Each player has three floats and either one or four integer words.
// Allow one reason per decision. In a compact trace, player i's furthest
// sight starts at most 4*(n-i) + (kick+sight)*i + kick words from its row.
// Zero means no offset. Action codes start at one.
const decisionStride = (count: number, n: number) =>
  actions.length < 16 && count * n <= 4096 && n * (kick + sight) <= 255 ? 4 : 7

// Each observer has a byte offset into the older ages. Two bits per
// track encode 0, 1, an exact older byte, or absence. Keep the dense
// trace if packing would grow it or an observer offset would overflow.
const older = 2, missing = 3
const ageHeader = (n: number) => n + Math.ceil(n * n / 4)
// If byte offsets might exceed Int32, keep this packet dense and
// index whole traces as before. The sign still marks dense storage.
const ageUnit = (count: number, n: number) => count * n * n > 2 ** 31 ? n * n : 1

function packAges(ages: Uint8Array, start: number, tracks: Uint8Array, n: number) {
  const payload = start + ageHeader(n), limit = start + tracks.length
  if (payload >= limit) return
  ages.fill(0, start + n, payload)
  let end = payload
  for (let i = 0; i < n; i++) {
    if (end - payload > 255) return
    ages[start + i] = end - payload
    for (let j = i * n; j < (i + 1) * n; j++) {
      const age = tracks[j]
      const tag = age === absent ? missing : Math.min(older, age)
      ages[start + n + Math.floor(j / 4)] |= tag << (2 * (j % 4))
      if (tag === older) {
        ages[end++] = age
        if (end === limit) return
      }
    }
  }
  return end
}

// Compare exactly what the archive stores, including signed zero. Equal
// positions alone say nothing about two observers' velocity estimates.
function sameSight(a: Float32Array, i: number, ball: NonNullable<Belief['ball']>) {
  return Object.is(a[i], Math.fround(ball.age)) &&
    Object.is(a[i+1], Math.fround(ball.x)) && Object.is(a[i+2], Math.fround(ball.y)) &&
    Object.is(a[i+3], Math.fround(ball.vx)) && Object.is(a[i+4], Math.fround(ball.vy))
}

type Identity = Pick<Player, 'id' | 'number' | 'team' | 'keeper'>
export type Packet = {
  first: number, count: number, roster?: Identity[]
  turns: Float32Array // x, y, z in radians for each 120 Hz interval following the pose
  rows: Int32Array // decision offsets by tick (-1 if skipped), then age offsets (complemented if dense)
  bootIndex: Uint32Array, swings: Float32Array
  poses: Float32Array, decisions: Float32Array, ages: Uint8Array, reasons: string[]
  events: MatchEvent[], hits: FrameImpact[], changes: Command[], halfEnd?: HalfEnd, final?: MatchFrame
}

export function packetArrays(p: Packet) {
  return [p.poses, p.bootIndex, p.swings, p.turns, p.rows, p.decisions, p.ages]
}

export function* record(config: Fixture, size = 10 * TICK_HZ): Generator<Packet> {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Invalid recording size.')
  const last = config.halfSeconds * 2 * TICK_HZ
  const roster = config.teams.flatMap(t => t.plan.roles)
  const n = roster.length, stride = poseStride(n)
  const identities = new Map<string, number>()
  let views: Belief[] = []
  // One generator, one set of live minds, coaches, motor and referee for the
  // entire recording. A transfer boundary cannot advance or reset them.
  const turn = new Float32Array(3 * substeps)
  const game = match(config, {
    observe(view) { views.push(view) },
    turn(step, x, y, z) {
      const i = 3 * (step % substeps)
      turn[i] = x
      turn[i + 1] = y
      turn[i + 2] = z
    },
  })
  // Read the next interval before transferring this packet. A late touch
  // identifies the decision that drove it, including the last row in a chunk.
  // The lookahead only selects what to retain. It never feeds a controller.
  function advance() {
    views = []
    const sample = game.next()
    if (sample.done) throw new Error('The simulation ended before full time.')
    return { sample: sample.value, views }
  }
  let current = advance()
  let previous: MatchFrame['intents'] = []
  // Only the trimmed copies leave the generator. Even if every tick has a
  // trace, one packet's scratch space is enough for the whole recording.
  const ticks = Math.min(size, last + 1), capacity = ticks * n
  const decisions = new Float32Array(capacity * (decisionStride(ticks, n) + kick + sight))
  const codes = new Uint32Array(decisions.buffer)
  const ages = new Uint8Array(capacity * n)
  const tracks = new Uint8Array(n * n)
  const swings = new Float32Array(capacity)
  for (let first = 0; first <= last; first += size) {
    const count = Math.min(size, last - first + 1)
    const mind = decisionStride(count, n)
    const unit = ageUnit(count, n)
    const poses = new Float32Array(stride * count)
    const bootIndex = new Uint32Array(count + 3 * Math.ceil(count * n / 32))
    const rows = new Int32Array(2 * count).fill(-1)
    const turns = new Float32Array(count * turn.length)
    const packet: Packet = { first, count, turns, poses, bootIndex, swings, rows, decisions, ages,
      reasons: [], events: [], hits: [], changes: [] }
    let ageBytes = 0, used = 0, swingCount = 0
    const reasons = new Map<string, number>()
    for (let k = 0; k < count; k++) {
      const { sample, views: eyes } = current
      const { frame, period, events, frameHits, changes } = sample
      const { tick, players, boots, ball, score } = frame
      if (tick !== first + k || players.length !== n) throw new Error('Unexpected tick or roster.')
      if (!tick) packet.roster = players.map(({ id, number, team, keeper }, i) => {
        identities.set(id, i)
        return { id, number, team, keeper }
      })
      packet.events.push(...events)
      if (sample.halfEnd) packet.halfEnd = sample.halfEnd
      if (tick < last) {
        turn.fill(0) // no rotation during a restart wait
        current = advance()
        turns.set(turn, k * turn.length)
      }
      if (tick % traceStep === 0 || tick === last || events.length ||
        current.sample.events.some(e => e.decisionTick === tick || e.kind === 'goal') ||
        frame.intents.some((p, i) => p.chosenAt === tick || (p.swing > 0 && !previous[i]?.swing))) {
        rows[k] = used
        tracks.fill(absent)
        used += n * mind
      }
      previous = frame.intents
      if (frameHits) packet.hits.push(...frameHits)
      packet.changes.push(...changes)
      let b = stride * k
      poses[b++] = ball.x
      poses[b++] = ball.y
      poses[b++] = ball.z
      poses[b++] = score[0]
      poses[b++] = score[1]
      poses[b++] = period
      bootIndex[k] = swingCount
      let lastSight = -1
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
        const sampleIndex = k * n + i
        const mask = bootMasks(count, sampleIndex), bit = 1 << (sampleIndex % 32)
        if (boot.plant) bootIndex[mask] |= bit
        if (boot.plant < 0 || Object.is(boot.plant, -0)) bootIndex[mask + 1] |= bit
        if (!Object.is(boot.swing, 0)) {
          bootIndex[mask + 2] |= bit
          swings[swingCount++] = boot.swing
        }
        const view = eyes[i]
        if (!view || view.tick !== tick || view.self.id !== p.id || identities.get(p.id) !== i) throw new Error('Decision order changed.')
        poses[b++] = view.gaze ?? NaN
        if (rows[k] < 0) continue
        const plan = frame.intents[i]
        let code = reasons.get(plan.reason)
        if (code === undefined) {
          code = packet.reasons.push(plan.reason) - 1
          reasons.set(plan.reason, code)
        }
        const start = rows[k] + i * mind
        decisions[start] = plan.target.x
        decisions[start+1] = plan.target.y
        decisions[start+2] = plan.facing
        let kickOffset = 0, sightOffset = 0
        if (plan.aim || plan.chosenAt !== undefined || !Object.is(plan.swing, 0)) {
          kickOffset = used - start
          decisions[used++] = plan.swing
          decisions[used++] = plan.aim?.x ?? NaN
          decisions[used++] = plan.aim?.y ?? NaN
          decisions[used++] = plan.chosenAt ?? -1
        }
        const seen = view.ball
        if (seen) {
          if (lastSight < 0 || !sameSight(decisions, lastSight, seen)) {
            lastSight = used
            decisions[used++] = seen.age
            decisions[used++] = seen.x
            decisions[used++] = seen.y
            decisions[used++] = seen.vx
            decisions[used++] = seen.vy
          }
          sightOffset = lastSight - start
        }
        const action = actions.indexOf(plan.action) + 1
        if (mind === 4) codes[start+3] = action | code << 4 | kickOffset << 16 | sightOffset << 24
        else {
          codes[start+3] = action
          codes[start+4] = code
          codes[start+5] = kickOffset
          codes[start+6] = sightOffset
        }
        for (let j = 0; j < view.others.length; j++) {
          const q = view.others[j]
          tracks[i * n + identities.get(q.id)!] = Math.round(q.age * TICK_HZ)
        }
      }
      if (rows[k] >= 0) {
        const end = unit === 1 ? packAges(ages, ageBytes, tracks, n) : undefined
        if (end === undefined) {
          rows[count + k] = ~(ageBytes / unit)
          ages.set(tracks, ageBytes)
          ageBytes += tracks.length
        } else {
          rows[count + k] = ageBytes
          ageBytes = end
        }
      }
      if (tick === last) packet.final = frame
    }
    packet.swings = swings.slice(0, swingCount)
    // Copy as words. Some integer bit patterns would be NaNs as floats.
    packet.decisions = new Float32Array(codes.slice(0, used).buffer)
    packet.ages = ages.slice(0, ageBytes)
    yield packet
  }
}

export type Picture = {
  beliefs: Pick<Belief, 'self' | 'gaze' | 'ball'>[]
  tick: number, players: Runner[], boots: Boot[], ball: MatchFrame['ball'], score: [number, number], period: number
}

export class Archive {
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
    this.changes.push(...data.changes)
    this.end += data.count
    for (const array of packetArrays(data)) this.bytes += array.byteLength
    this.final = data.final
  }

  // Only offline consumers request the full lists. The viewer reads packets directly.
  get events() { return this.packets.flatMap(p => p.events) }
  get hits() { return this.packets.flatMap(p => p.hits) }

  private packetIndex(tick: number) {
    if (!Number.isInteger(tick) || tick < 0 || tick > this.end) throw new RangeError('Tick outside recording.')
    return Math.floor(tick / this.packets[0].count)
  }

  packet(tick: number) {
    return this.packets[this.packetIndex(tick)]
  }

  // The first contact of the next interval can fall exactly on the final tick.
  packetsFor(first: number, last: number) {
    return this.packets.slice(this.packetIndex(first), this.packetIndex(Math.min(last + 1, this.end)) + 1)
  }

  lastTouch(player: string, time: number) {
    const through = Math.min(this.end, Math.ceil(time * TICK_HZ) + 1)
    for (let i = this.packetIndex(through); i >= 0; i--) {
      const touch = this.packets[i].events.findLast(e => e.time <= time && e.player === player &&
        (e.kind === 'strike' || e.kind === 'touch'))
      if (touch) return touch
    }
  }

  // Camera history only needs the ball, without decoding the whole team.
  ballX(tick: number) {
    const { poses, first } = this.packet(tick)
    return poses[(tick - first) * poseStride(this.roster.length)]
  }

  frame(tick: number): Picture {
    const { poses: a, first, count, bootIndex, swings } = this.packet(tick)
    const row = tick - first, n = this.roster.length
    let i = row * poseStride(n), swing = bootIndex[row]
    const ball = { x: a[i++], y: a[i++], z: a[i++] }
    const score: [number, number] = [a[i++], a[i++]]
    const period = a[i++]
    const boots: Boot[] = []
    const beliefs: Picture['beliefs'] = []
    const observed = this.traceTick(tick)
    const players = this.roster.map((id, index) => {
      const x = a[i++], y = a[i++], facing = a[i++], vx = a[i++], vy = a[i++]
      const sample = row * n + index
      const mask = bootMasks(count, sample), bit = 1 << (sample % 32)
      const magnitude = bootIndex[mask] & bit ? 1 : 0
      const plant = (bootIndex[mask + 1] & bit ? -magnitude : magnitude) as Boot['plant']
      boots.push({ x: a[i++], y: a[i++], phase: a[i++], plant, swing: bootIndex[mask + 2] & bit ? swings[swing++] : 0 })
      const self = { ...id, x, y, facing, vx, vy, speed: Math.hypot(vx, vy) }
      const eyes: Picture['beliefs'][number] = { self, gaze: readBearing(a[i++]) }
      if (id.keeper) {
        // Gate the ready stance on this keeper's recorded sighting only.
        // No interpolation through occlusion, a chunk boundary or half-time.
        const trace = this.trace(observed, index)
        if (trace.ball && trace.period === period) {
          eyes.ball = trace.ball
          eyes.ball.age += (tick - observed) / TICK_HZ
        }
      }
      beliefs.push(eyes)
      return self
    })
    return { tick, players, ball, boots, score, period, beliefs }
  }

  traceTick(at: number) {
    let tick = Math.floor(at)
    while (tick > 0) {
      const packet = this.packet(tick)
      if (packet.rows[tick - packet.first] >= 0) break
      tick--
    }
    return tick
  }

  private trace(tick: number, index: number) {
    const packet = this.packet(tick)
    const { first, decisions: a, poses } = packet
    const n = this.roster.length
    if (!this.roster[index]) throw new RangeError('Unknown player.')
    const mind = decisionStride(packet.count, n)
    const i = packet.rows[tick - first] + index * mind
    const pose = (tick - first) * poseStride(n)
    const codes = new Uint32Array(a.buffer, a.byteOffset, a.length)
    const word = codes[i+3]
    const b = i + (mind === 4 ? word >>> 24 : codes[i+6])
    const ball = b === i ? undefined : { age: a[b], x: a[b+1], y: a[b+2], vx: a[b+3], vy: a[b+4] }
    return { i, packet, pose, period: poses[pose + header - 1], ball, mind, word, codes }
  }

  inspect(at: number, index: number) {
    const tick = this.traceTick(at)
    const { i, packet, pose, ball, mind, word, codes } = this.trace(tick, index)
    const { decisions: a, reasons, ages, poses } = packet
    const n = this.roster.length
    const start = packet.rows[packet.count + tick - packet.first]
    const dense = start < 0 ? ~start * ageUnit(packet.count, n) : 0
    let extra = start < 0 ? 0 : start + ageHeader(n) + ages[start + index]
    const tracks = []
    for (let j = 0; j < n; j++) {
      const slot = index * n + j
      let age
      if (start < 0) age = ages[dense + slot]
      else {
        const tag = (ages[start + n + Math.floor(slot / 4)] >> (2 * (slot % 4))) & 3
        age = tag === missing ? absent : tag === older ? ages[extra++] : tag
      }
      if (age !== absent) tracks.push({ ...this.roster[j], age: age / TICK_HZ })
    }
    const gaze = readBearing(poses[pose + header + index * body + bearing])
    const action = mind === 4 ? word & 15 : word
    const reason = mind === 4 ? (word >>> 4) & 4095 : codes[i+4]
    const k = i + (mind === 4 ? (word >>> 16) & 255 : codes[i+5])
    return { tick, tracks, gaze, action: actions[action-1], reason: reasons[reason],
      target: { x: a[i], y: a[i+1] }, facing: a[i+2], swing: k === i ? 0 : a[k],
      aim: k === i || Number.isNaN(a[k+1]) ? undefined : { x: a[k+1], y: a[k+2] },
      chosenAt: k === i || a[k+3] < 0 ? undefined : a[k+3], ball }
  }
}
