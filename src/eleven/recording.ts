import { TICK_HZ, type Player } from '../types.ts'
import { cos, sin } from '../small-match/angles.ts'
import { substeps } from '../small-match/engine.ts'
import { OFFSET, type Action, type Belief, type Boot, type FrameImpact, type MatchEvent, type MatchFrame, type Runner } from '../small-match/model.ts'
import { checkDeltas, header, packPoses, unpackPoses } from './poses.ts'
import { match, type Command, type Fixture, type HalfEnd } from './match.ts'

// Keep exact events and the final frame. Sample decisions every four ticks and at key actions.
export const traceStep = 4
const requiredTrace = (tick: number, last?: number) => tick % traceStep === 0 || tick === last
const turnStride = 3 * substeps
// Record achieved gaze at the body rate, independent of sparse decision traces.
const bearing = 6, body = bearing + 1
// One payload offset per tick. Each group of 32 boots has three masks
// (plant magnitude, plant sign, swing present) and one correction byte per boot.
const bootWords = 3 + 32 / 4
const bootSize = (count: number, n: number) => count + bootWords * Math.ceil(count * n / 32)
const bootMasks = (count: number, sample: number) => count + bootWords * Math.floor(sample / 32)
const correctionWord = (mask: number, sample: number) => mask + 3 + Math.floor(sample % 32 / 4)
const corrections = (index: Uint32Array, mask: number, sample: number) =>
  index[correctionWord(mask, sample)] >>> (8 * (sample % 4)) & 255

// Predict from the stored pose, never the higher precision simulation.
// Each nibble holds the difference in Float32 bit patterns biased by 7.
// Larger differences (including sign changes) use the original Float32.
const exact = 15
const floats = new Float32Array(2), bits = new Int32Array(floats.buffer)
function correction(predicted: number, actual: number) {
  floats[0] = predicted
  floats[1] = actual
  const code = bits[1] - bits[0] + 7
  return code >= 0 && code < exact && Number.isFinite(floats[0]) ? code : exact
}

function corrected(predicted: number, code: number) {
  floats[0] = predicted
  bits[0] += code - 7
  return floats[0]
}

const kick = 4, sight = 5
const poseStride = (n: number) => header + n * body
const storedStride = (packet: Packet, n: number) => packet.deltas ? header : poseStride(n)
const readBearing = (value: number) => Number.isNaN(value) ? undefined : value
const absent = 255
const actions: Action[] = ['scan','chase','receive','carry','pass','shoot','support','cover','press','hold']

// Each player has three floats and either one or four integer words.
// Allow one reason per decision. In a compact trace, player i's furthest
// sight starts at most 4*(n-i) + (kick+sight)*i + kick words from its row.
// Zero means no offset. Action codes start at one.
const decisionStride = (count: number, n: number) =>
  actions.length < 16 && count * n <= 4096 && n * (kick + sight) <= 255 ? 4 : 7
const playerCount = (config: Fixture) => config.teams.reduce((count, team) => count + team.plan.roles.length, 0)
export const defaultPacketRows = 10 * TICK_HZ

export function compactDecisions(config: Fixture, rows: number) {
  return decisionStride(rows, playerCount(config)) === 4
}

function sameSight(words: Uint32Array, a: number, b: number) {
  for (let i = 0; i < sight; i++) if (words[a + i] !== words[b + i]) return false
  return true
}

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

type Identity = Pick<Player, 'id' | 'number' | 'team' | 'keeper'>
// Bump when the same buffers would decode differently in an older reader.
const packetLayout = 3
export type Packet = {
  layout: number, first: number, count: number, roster?: Identity[]
  turns: Float32Array // x, y, z in radians for each 120 Hz interval following the pose
  rows: Int32Array // decision offsets by tick (-1 if skipped), then age offsets (complemented if dense)
  bootIndex: Uint32Array, bootValues: Float32Array // explicit x, y and swing in roster order, when present
  poses: Float32Array // full rows, or just the six header values per tick when deltas are present
  deltas?: Uint8Array
  decisions: Float32Array, ages: Uint8Array, reasons: string[]
  events: MatchEvent[], hits: FrameImpact[], changes: Command[], halfEnd?: HalfEnd, final?: MatchFrame
}

export function packetArrays(p: Packet) {
  const arrays = [p.poses, p.bootIndex, p.bootValues, p.turns, p.rows, p.decisions, p.ages]
  if (p.deltas !== undefined) arrays.push(p.deltas)
  return arrays
}

export function* record(config: Fixture, size = defaultPacketRows): Generator<Packet> {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Invalid recording size.')
  const last = config.halfSeconds * 2 * TICK_HZ
  const n = playerCount(config)
  const stride = poseStride(n)
  const identities = new Map<string, number>()
  let views: Belief[] = []
  const turn = new Float32Array(turnStride)
  const game = match(config, {
    observe(view) { views.push(view) },
    turn(step, x, y, z) { turn.set([x, y, z], 3 * (step % substeps)) },
  })
  // Look ahead one interval so even a late contact retains its decision across packet boundaries.
  function advance() {
    views = []
    const sample = game.next()
    if (sample.done) throw new Error('The simulation ended before full time.')
    return sample.value
  }
  let sample = advance()
  let previous: MatchFrame['intents'] = []
  // Copy only used storage so transferring a packet leaves the scratch buffers intact.
  const ticks = Math.min(size, last + 1), capacity = ticks * n
  // One decoded packet costs roughly the savings on four to five packed ones.
  // Keep short recordings raw, including a large first packet with a small tail.
  const packLater = last + 1 >= 6 * ticks
  const decisions = new Float32Array(capacity * (decisionStride(ticks, n) + kick + sight))
  const codes = new Uint32Array(decisions.buffer)
  const sights = new Uint32Array(n)
  const ages = new Uint8Array(capacity * n)
  const tracks = new Uint8Array(n * n)
  const bootValues = new Float32Array(3 * capacity)
  for (let first = 0; first <= last; first += size) {
    const count = Math.min(size, last - first + 1)
    const mind = decisionStride(count, n)
    const unit = ageUnit(count, n)
    const poses = new Float32Array(stride * count)
    const bootIndex = new Uint32Array(bootSize(count, n))
    const rows = new Int32Array(2 * count).fill(-1)
    const turns = new Float32Array(count * turn.length)
    const packet: Packet = { layout: packetLayout, first, count, turns, poses, bootIndex, bootValues, rows, decisions, ages,
      reasons: [], events: [], hits: [], changes: [] }
    let ageBytes = 0, used = 0, bootCount = 0
    const reasons = new Map<string, number>()
    for (let k = 0; k < count; k++) {
      const eyes = views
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
        sample = advance()
        turns.set(turn, k * turn.length)
      }
      if (requiredTrace(tick, last) || events.length ||
        sample.events.some(e => e.decisionTick === tick || e.kind === 'goal') ||
        frame.intents.some((p, i) => p.chosenAt === tick || (p.swing > 0 && !previous[i]?.swing))) {
        rows[k] = used
        tracks.fill(absent)
        used += n * mind
      }
      previous = frame.intents
      if (frameHits) packet.hits.push(...frameHits)
      packet.changes.push(...changes)
      const row = stride * k
      poses.set([ball.x, ball.y, ball.z, score[0], score[1], period], row)
      bootIndex[k] = bootCount
      let sightCount = 0
      for (let i = 0; i < n; i++) {
        const p = players[i], boot = boots[i], view = eyes[i]
        if (!view || view.tick !== tick || view.self.id !== p.id || identities.get(p.id) !== i) throw new Error('Decision order changed.')
        const pose = row + header + i * body
        poses.set([p.x, p.y, p.facing, p.vx, p.vy, boot.phase, view.gaze ?? NaN], pose)
        const sampleIndex = k * n + i
        const mask = bootMasks(count, sampleIndex), bit = 1 << (sampleIndex % 32)
        const dx = correction(poses[pose] + OFFSET * cos(poses[pose + 2]), boot.x)
        const dy = correction(poses[pose + 1] + OFFSET * sin(poses[pose + 2]), boot.y)
        bootIndex[correctionWord(mask, sampleIndex)] |= (dx | dy << 4) << (8 * (sampleIndex % 4))
        if (dx === exact) bootValues[bootCount++] = boot.x
        if (dy === exact) bootValues[bootCount++] = boot.y
        if (boot.plant) bootIndex[mask] |= bit
        if (boot.plant < 0 || Object.is(boot.plant, -0)) bootIndex[mask + 1] |= bit
        if (!Object.is(boot.swing, 0)) {
          bootIndex[mask + 2] |= bit
          bootValues[bootCount++] = boot.swing
        }
        if (rows[k] < 0) continue
        const plan = frame.intents[i]
        const code = reasons.get(plan.reason) ?? reasons.size
        if (code === reasons.size) reasons.set(plan.reason, code)
        const start = rows[k] + i * mind
        decisions.set([plan.target.x, plan.target.y, plan.facing], start)
        let kickOffset = 0, sightOffset = 0
        if (plan.aim || plan.chosenAt !== undefined || !Object.is(plan.swing, 0)) {
          kickOffset = used - start
          decisions.set([plan.swing, plan.aim?.x ?? NaN, plan.aim?.y ?? NaN, plan.chosenAt ?? -1], used)
          used += kick
        }
        const seen = view.ball
        if (seen) {
          // Stage in the unused tail to compare exact Float32 bits, including signed zero.
          decisions[used] = seen.age
          decisions[used + 1] = seen.x
          decisions[used + 2] = seen.y
          decisions[used + 3] = seen.vx
          decisions[used + 4] = seen.vy
          let j = 0
          while (j < sightCount && !sameSight(codes, sights[j], used)) j++
          if (j === sightCount) {
            sights[sightCount++] = used
            used += sight
          }
          sightOffset = sights[j] - start
        }
        const action = actions.indexOf(plan.action) + 1
        if (mind === 4) codes[start+3] = action | code << 4 | kickOffset << 16 | sightOffset << 24
        else codes.set([action, code, kickOffset, sightOffset], start + 3)
        for (const q of view.others) tracks[i * n + identities.get(q.id)!] = Math.round(q.age * TICK_HZ)
      }
      if (rows[k] >= 0) {
        const end = unit === 1 ? packAges(ages, ageBytes, tracks, n) : undefined
        rows[count + k] = end === undefined ? ~(ageBytes / unit) : ageBytes
        if (end === undefined) ages.set(tracks, ageBytes)
        ageBytes = end ?? ageBytes + tracks.length
      }
      if (tick === last) packet.final = frame
    }
    packet.reasons = [...reasons.keys()]
    packet.bootValues = bootValues.slice(0, bootCount)
    // Copy as words. Some integer bit patterns would be NaNs as floats.
    packet.decisions = new Float32Array(codes.slice(0, used).buffer)
    packet.ages = ages.slice(0, ageBytes)
    // Leave kickoff and packets shorter than a second on the direct path.
    if (packLater && first && count >= TICK_HZ) {
      const packed = packPoses(poses, count, stride)
      if (packed) {
        packet.poses = packed.poses
        packet.deltas = packed.deltas
      }
    }
    yield packet
  }
}

export type Picture = {
  beliefs: Pick<Belief, 'self' | 'gaze' | 'ball'>[]
  tick: number, players: Runner[], boots: Boot[], ball: MatchFrame['ball'], score: [number, number], period: number
}

// Check the shared packet boundaries once, before publishing any part of it.
function checkedBytes(packet: Packet, n: number) {
  let bytes = 0
  for (const array of packetArrays(packet)) {
    if (!ArrayBuffer.isView(array) || !(array.buffer instanceof ArrayBuffer))
      throw new Error('Missing match recording buffer.')
    // Both empty and detached arrays have length zero. Only detached ones throw on at().
    if (!array.byteLength) {
      try { array.at(0) }
      catch { throw new Error('Detached match recording buffer.') }
    }
    bytes += array.byteLength
  }
  const { first, count, rows, poses, deltas, turns, decisions, final, bootIndex, bootValues } = packet
  if ((deltas !== undefined && !(deltas instanceof Uint8Array)) ||
    !(poses instanceof Float32Array) || poses.length !== count * storedStride(packet, n) ||
    !(bootIndex instanceof Uint32Array) || bootIndex.length !== bootSize(count, n) ||
    !(bootValues instanceof Float32Array) || turns.length !== count * turnStride || rows.length !== 2 * count)
    throw new Error('Invalid match recording dimensions.')
  if (deltas) checkDeltas(deltas, count, poseStride(n))

  // A missing explicit coordinate would shift every later value in the row.
  let values = 0
  for (let k = 0; k < count; k++) {
    if (bootIndex[k] !== values) throw new Error('Invalid match recording boot offset.')
    for (let sample = k * n; sample < (k + 1) * n; sample++) {
      const mask = bootMasks(count, sample), code = corrections(bootIndex, mask, sample)
      if ((code & 15) === exact) values++
      if (code >>> 4 === exact) values++
      if (bootIndex[mask + 2] & (1 << (sample % 32))) values++
    }
  }
  if (values !== bootValues.length) throw new Error('Invalid match recording boot payload.')

  // Each trace must fit all player rows before the next trace starts.
  const width = n * decisionStride(count, n)
  let end = decisions.length
  for (let k = count - 1; k >= 0; k--) {
    const start = rows[k]
    if (start === -1 && !requiredTrace(first + k, final?.tick)) continue
    if (start < 0 || start + width > end) throw new Error('Invalid match recording trace.')
    end = start
  }
  if (end !== 0) throw new Error('Invalid match recording trace start.')
  return bytes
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
    if (data.layout !== packetLayout) throw new Error('Incompatible match recording. Reload to restart.')
    const { first, count, roster, final } = data
    if (first !== this.end + 1 || this.final || !Number.isSafeInteger(count) || count < 1)
      throw new Error('Missing or out-of-order match recording.')
    // packetIndex divides by the first packet's count on every seek.
    const stride = this.packets[0]?.count ?? count
    if (count > stride || (final ? final.tick !== first + count - 1 : count !== stride))
      throw new Error('Inconsistent match recording length.')
    if (first === 0 ? !roster?.length : roster !== undefined)
      throw new Error('Unexpected match recording roster.')
    const bytes = checkedBytes(data, (roster ?? this.roster).length)
    this.changes.push(...data.changes)
    if (roster) this.roster = roster
    if (data.halfEnd) this.halfEnd = data.halfEnd
    this.packets.push(data)
    this.end += count
    this.bytes += bytes
    this.final = final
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

  ballX(tick: number) {
    const packet = this.packet(tick)
    return packet.poses[(tick - packet.first) * storedStride(packet, this.roster.length)]
  }

  // No packet or public picture aliases the one reusable decode buffer.
  #decoded?: { packet: Packet, poses: Float32Array }

  #readPoses(packet: Packet) {
    if (!packet.deltas) return packet.poses
    if (this.#decoded?.packet !== packet) {
      const stride = poseStride(this.roster.length)
      const poses = this.#decoded?.poses ?? new Float32Array(this.packets[0].count * stride)
      unpackPoses(packet.poses, packet.deltas, stride, poses)
      this.#decoded = { packet, poses }
    }
    return this.#decoded.poses
  }

  frame(tick: number): Picture {
    const packet = this.packet(tick)
    const { first, count, bootIndex, bootValues } = packet
    const a = this.#readPoses(packet)
    const row = tick - first, n = this.roster.length
    let i = row * poseStride(n), value = bootIndex[row]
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
      const code = corrections(bootIndex, mask, sample), dx = code & 15, dy = code >>> 4
      boots.push({
        x: dx === exact ? bootValues[value++] : corrected(x + OFFSET * cos(facing), dx),
        y: dy === exact ? bootValues[value++] : corrected(y + OFFSET * sin(facing), dy),
        phase: a[i++], plant, swing: bootIndex[mask + 2] & bit ? bootValues[value++] : 0,
      })
      const self = { ...id, x, y, facing, vx, vy, speed: Math.hypot(vx, vy) }
      const eyes: Picture['beliefs'][number] = { self, gaze: readBearing(a[i++]) }
      if (id.keeper) {
        // Use only the keeper's last sighting from this half.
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
    // A keeper can consult a trace in the preceding packet mid-frame.
    // Reading just its header leaves the current player's poses intact.
    const start = (tick - first) * storedStride(packet, n)
    return { i, packet, pose, period: poses[start + header - 1], ball, mind, word, codes }
  }

  inspect(at: number, index: number) {
    const tick = this.traceTick(at)
    const { i, packet, pose, ball, mind, word, codes } = this.trace(tick, index)
    const { decisions: a, reasons, ages } = packet
    const poses = this.#readPoses(packet)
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
