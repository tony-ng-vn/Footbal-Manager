import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { ballOrientation } from '../src/eleven-view/ball.ts'
import { opening, restoreOpening } from '../src/eleven-view/opening.ts'
import { substeps } from '../src/small-match/engine.ts'
import type { Belief } from '../src/small-match/model.ts'
import { match, reference } from '../src/eleven/match.ts'
import { lookahead, packetRows, playbackRows, stripTicks } from '../src/eleven/playback.ts'
import { checkDeltas, packPoses, unpackPoses } from '../src/eleven/poses.ts'
import { Archive, packetArrays, record, traceStep } from '../src/eleven/recording.ts'
import { Playback, strip } from '../src/eleven-view/presentation.ts'
import { TICK_HZ } from '../src/types.ts'

test('the archive rejects incompatible or incomplete transfers before publishing any ticks', () => {
  const config = reference(83167)
  config.halfSeconds = .6
  const [sender] = record(config, 6)
  const first = structuredClone(sender, { transfer: packetArrays(sender).map(a => a.buffer) })
  const unversioned = { ...first }
  Reflect.deleteProperty(unversioned, 'layout')
  const archive = new Archive()
  for (const packet of [
    unversioned, { ...first, layout: 1 }, { ...first, layout: 3 }, { ...first, layout: first.layout + 1 },
    sender, { ...first, roster: undefined },
    { ...first, poses: first.poses.slice(1) }, { ...first, turns: first.turns.slice(1) },
    { ...first, bootIndex: first.bootIndex.slice(0, -1) },
    { ...first, bootIndex: first.bootIndex.with(1, first.bootIndex[1] + 1) },
    { ...first, bootValues: new Float32Array(first.bootValues.length + 1) },
    { ...first, rows: first.rows.slice(0, first.count) },
    { ...first, rows: first.rows.with(0, -1) },
    { ...first, rows: first.rows.with(4, 0) },
    { ...first, rows: first.rows.with(4, first.decisions.length) },
  ]) {
    assert.throws(() => archive.append(packet), /recording/)
    assert.deepEqual(archive, new Archive())
  }
  // Dropping just one buffer must also fail, even if its payload can be empty.
  for (const i of packetArrays(first).keys()) {
    const partial = structuredClone(first)
    const buffer = packetArrays(partial)[i].buffer
    structuredClone(buffer, { transfer: [buffer] })
    assert.throws(() => archive.append(partial), /Detached/)
    assert.deepEqual(archive, new Archive())
  }
  archive.append(first)
  assert.equal(archive.end, 5)
})

test('pose differences preserve Float32 bits at width changes and fall back on expansion', () => {
  const stride = 20, count = 3
  const bits = new Int32Array(count * stride)
  // Include a NaN payload, negative zero, both signed limits and a short final read.
  bits.set([0x7faacdef, -2147483648])
  bits.set([0, -2147483648, -32768, 32767, -32769, 32768, -8388608, 8388607,
    -8388609, 8388608, 2147483647, 0x7faacdef], 6)
  bits.copyWithin(stride, 0, stride)
  bits[stride + 6] = 0x7faacdef
  bits[stride + 7] = 0
  bits[2 * stride + 7] = 2147483647
  bits[bits.length - 1] = -1
  const packed = packPoses(new Float32Array(bits.buffer), count, stride)!
  // Pin the layout independently of the reader's interpretation of each width.
  assert.deepEqual([...packed.deltas.subarray(0, 3)], [0x5c, 0xea, 0xff])
  // A NaN velocity on row one and a NaN x on row two both predict zero.
  assert.equal(packed.deltas[3] >>> 6, 0)
  assert.equal(packed.deltas[7] & 3, 0)
  checkDeltas(packed.deltas, count, stride)
  const decoded = new Int32Array(bits.length).fill(42)
  unpackPoses(packed.poses, packed.deltas, stride, new Float32Array(decoded.buffer))
  assert.deepEqual(decoded, bits)
  bits.fill(0x40000000)
  bits.fill(0, stride, 2 * stride)
  assert.equal(packPoses(new Float32Array(bits.buffer), count, stride), undefined)
})

test('position corrections use both velocities and can end on a single signed byte', () => {
  const stride = 13, count = 3
  const poses = new Float32Array(stride * count), bits = new Int32Array(poses.buffer)
  poses.set([1, -1, 0, 3, -3], 6)
  poses.set([1.5, -1.5, 0, 15, -15], stride + 6)
  poses.set([2.25, -2.25, 0, 15, -15], 2 * stride + 6)
  bits[2 * stride + 6] += 128
  bits[2 * stride + 7] -= 128
  const packed = packPoses(poses, count, stride)!
  // The middle row needs no x or y bytes. The last uses two and one, then padding.
  assert.deepEqual([...packed.deltas.subarray(0, 6)], [0xcf, 3, 0xf0, 0x60, 0, 0])
  assert.deepEqual([...packed.deltas.subarray(-6)], [128, 0, 128, 0, 0, 0])
  checkDeltas(packed.deltas, count, stride)
  const output = new Float32Array(poses.length)
  unpackPoses(packed.poses, packed.deltas, stride, output)
  assert.deepEqual(new Int32Array(output.buffer), bits)
})

test('compressed packets reject damaged transfers and seek across earlier keeper traces', () => {
  const config = reference(42)
  config.halfSeconds = 3.5
  const raw = new Archive(), archive = new Archive()
  for (const packet of record(config, 72)) {
    assert.equal(packet.deltas, undefined)
    raw.append(packet)
  }
  const [first, next, ...rest] = Array.from(record(config, 21), p =>
    structuredClone(p, { transfer: packetArrays(p).map(a => a.buffer) }))
  assert.equal(first.deltas, undefined)
  assert.equal(rest.at(-1)!.deltas, undefined)
  const d = next.deltas!
  assert(d && rest[0].deltas)
  archive.append(first)
  const bytes = archive.bytes
  const detached = structuredClone(next)
  structuredClone(detached.deltas, { transfer: [detached.deltas!.buffer] })
  for (const invalid of [
    detached, { ...next, layout: 2 }, { ...next, layout: 3 }, rest[0], { ...next, poses: next.poses.slice(1) },
    { ...next, deltas: undefined }, { ...next, deltas: d.slice(0, -1) },
    { ...next, deltas: d.with(0, d[0] ^ 1) }, { ...next, deltas: d.with(-1, 1) }, { ...next, deltas: d.with(-3, 1) },
  ]) {
    assert.throws(() => archive.append(invalid), /recording/)
    assert.equal(archive.end, 20)
    assert.equal(archive.bytes, bytes)
  }
  for (const packet of [next, ...rest]) archive.append(packet)
  assert(archive.traceTick(42) < 42) // The keeper looks into the previous compressed packet.
  const saved = archive.frame(42)
  for (let tick = archive.end; tick >= 0; tick--) {
    assert.equal(archive.ballX(tick), raw.ballX(tick))
    assert.deepEqual(archive.frame(tick), raw.frame(tick))
    assert.deepEqual(archive.inspect(tick, tick % 22), raw.inspect(tick, tick % 22))
  }
  assert.deepEqual(saved, raw.frame(42))
})

test('only the final packet can be shorter than the seek stride', () => {
  const config = reference(83167)
  config.halfSeconds = .6
  const [first, ...rest] = record(config, 6)
  const short = [...record(config, 3)][2]
  const archive = new Archive()
  archive.append(first)
  assert.equal(short.first, archive.end + 1)
  assert.throws(() => archive.append(short), /recording/)
  assert.throws(() => archive.append({ ...short, final: rest.at(-1)!.final }), /recording/)
  assert.throws(() => archive.append({ ...rest[0], roster: first.roster }), /recording/)
  for (const packet of rest) archive.append(packet)
  assert.equal(archive.packet(9).first, 6)
  assert.equal(archive.packet(24).count, 1)
  assert.equal(archive.inspect(24, 0).tick, 24)
})

test('uneven chunks preserve every event, final frame and private sightings through halftime', () => {
  const config = reference(20261220)
  config.halfSeconds = 11
  const seeks = [0, 36, 37, 199, 200, 219, 220, 240, 440, 6, 0]
  const views = new Map<number, Map<string, Belief>>()
  const expected = [...match(config, { observe(view) {
    if (!seeks.some(t => view.tick <= t && t - view.tick < traceStep)) return
    if (!views.has(view.tick)) views.set(view.tick, new Map())
    views.get(view.tick)!.set(view.self.id, view)
  } })]
  for (const chunk of [37, 200]) {
    const archive = new Archive()
    for (const data of record(config, chunk)) archive.append(structuredClone(data))
    assert.deepEqual(archive.events, expected.flatMap(s => s.events))
    assert.deepEqual(archive.changes, expected.flatMap(s => s.changes))
    assert.deepEqual(archive.final, expected.at(-1)!.frame)
    for (const tick of seeks) {
      const sample = archive.frame(tick)
      const frame = expected[tick].frame
      assert.equal(sample.tick, tick)
      assert.deepEqual(sample.score, frame.score)
      assert.equal(sample.players.length, 22)
      for (const [i, player] of sample.players.entries()) {
        assert.equal(player.id, frame.players[i].id)
        const eyes = sample.beliefs[i]
        assert.equal(eyes.self.id, player.id)
        assert.equal(eyes.gaze, Math.fround(views.get(tick)!.get(player.id)!.gaze!))
        assert(Math.abs(player.x - frame.players[i].x) < .00001)
        assert(Math.abs(sample.boots[i].phase - frame.boots[i].phase) < .00001)
        const decision = archive.inspect(tick, i)
        assert(decision.tick <= tick && tick - decision.tick < traceStep)
        const { gaze, ball, others } = views.get(decision.tick)!.get(player.id)!
        assert.equal(decision.gaze, Math.fround(gaze!))
        assert.deepEqual(decision.ball, ball && {
          age: Math.fround(ball.age), x: Math.fround(ball.x), y: Math.fround(ball.y),
          vx: Math.fround(ball.vx), vy: Math.fround(ball.vy),
        })
        assert.deepEqual(new Map(decision.tracks.map(p => [p.id, p.age])), new Map(others.map(p => [p.id, p.age])))
        const plan = expected[decision.tick].frame.intents[i]
        assert.equal(decision.action, plan.action)
        assert.equal(decision.reason, plan.reason)
        assert.deepEqual(decision.target, { x: Math.fround(plan.target.x), y: Math.fround(plan.target.y) })
        assert.equal(decision.facing, Math.fround(plan.facing))
        assert.equal(decision.swing, Math.fround(plan.swing))
        assert.equal(decision.chosenAt, plan.chosenAt)
        assert.deepEqual(decision.aim, plan.aim && { x: Math.fround(plan.aim.x), y: Math.fround(plan.aim.y) })
        assert(!decision.tracks.some(p => p.id === player.id))
      }
    }
    // The same tick can be displayed from either overlapping strip.
    // Animate on absolute time while replaying each contact at its local time.
    for (const tick of [119, 120, 219, 220, 340, 120]) {
      const { first, frames, impacts } = strip(archive, config, tick)
      assert.equal(impacts.firstTick + frames[tick - first].tick, tick)
      const start = first / TICK_HZ, end = (first + frames.length - 1) / TICK_HZ
      assert.deepEqual(impacts.events, archive.events.filter(e => e.time >= start && e.time <= end &&
        !(end === config.halfSeconds && e.kind === 'restart' && e.time === end))
        .map(e => ({ ...e, time: e.time - start })))
    }
    assert.throws(() => archive.frame(441))
  }
})

test('linked views keep compact decisions without waiting for a later tick', () => {
  const game = reference(42)
  const rows = (tick: number) => playbackRows(game, tick)
  assert.equal(rows(stripTicks), packetRows)
  assert.equal(rows(stripTicks + 1), 186)
  // Tick 145 with padding fits in 186 rows. Tick 146 still needs a single delivery.
  assert.equal(rows(145), 186)
  assert.equal(rows(146), 200)
  assert.equal(rows(159), 200)
  assert.equal(rows(160), 186)
  assert.equal(rows(513), 186)
  const half = game.halfSeconds * TICK_HZ
  // 180 divides the old cutoff exactly. A 186-row packet would cross it.
  assert.equal(rows(half - lookahead - 1), 180)
  assert.equal(rows(half), 186)
  assert.equal(rows(2 * half - lookahead - 1), 180)
  assert.equal(rows(2 * half), 186)
  game.halfSeconds = 4.65 // A single 187-row packet reaches full time.
  assert.equal(rows(186), 200)
})

test('a return keeps only the whole packets needed for the linked view, within the storage limit', () => {
  const archive = new Archive()
  const [first, second] = record(reference(83167), packetRows)
  archive.append(first)
  assert.equal(opening(archive, stripTicks + 1), undefined)
  archive.append(second)
  assert.deepEqual(opening(archive, stripTicks), [first])
  assert.deepEqual(opening(archive, stripTicks + 1), [first, second])
  // A small view into a large allocation would retain the whole allocation.
  const large = new Uint8Array(4 * 1024 * 1024)
  large.set(second.ages)
  second.ages = large.subarray(0, second.ages.length)
  const weak = opening(archive, stripTicks + 1)
  assert(weak && 'weak' in weak)
  assert.deepEqual(restoreOpening(weak), [first, second])
  assert.deepEqual(opening(archive, stripTicks), [first])
  second.ages = new Uint8Array(2 * large.length).subarray(0, second.ages.length)
  assert.equal(opening(archive, stripTicks + 1), undefined)
})

test('long links can reuse a complete opening weakly, with bounded restore work', () => {
  const archive = new Archive()
  const rows = 160 // A multiple of traceStep keeps repeated decision samples aligned.
  const [first, next] = record(reference(83167), rows)
  archive.append(first)
  // Repeat a valid non-roster packet to exercise packet boundaries cheaply.
  while (archive.end < 8192) archive.append({ ...next, first: archive.end + 1 })
  const link = (count: number) => opening(archive, count * rows - 1 - lookahead)
  assert(Array.isArray(link(25)))
  const weak = link(26)
  assert(weak && 'weak' in weak)
  assert.deepEqual(restoreOpening(weak), archive.packets.slice(0, 26))
  weak.weak[12].deref = () => undefined
  assert.deepEqual(restoreOpening(weak), [])
  assert(link(51))
  assert.equal(opening(archive, 51 * rows - lookahead), undefined)
})

test('each trace stores one copy of each distinct private ball sighting', () => {
  // This opening includes sightings that differ only in the sign of zero velocity.
  const config = reference(42)
  const [packet] = record(config, packetRows)
  const words = new Uint32Array(packet.decisions.buffer)
  const views: Belief[] = []
  const seconds = (packet.count - 1) / TICK_HZ
  for (const { frame } of match(config, { seconds, observe(view) { views.push(view) } })) {
    assert.equal(views.length, frame.players.length)
    const row = packet.rows[frame.tick]
    const locations = new Map<string, number>()
    if (row >= 0) for (const [i, { ball }] of views.entries()) {
      const start = row + 4 * i, offset = words[start + 3] >>> 24
      if (!ball) { assert.equal(offset, 0); continue }
      const expected = Float32Array.of(ball.age, ball.x, ball.y, ball.vx, ball.vy)
      const key = new Uint32Array(expected.buffer).join()
      const at = start + offset
      assert.deepEqual(packet.decisions.subarray(at, at + 5), expected)
      if (locations.has(key)) assert.equal(at, locations.get(key))
      else locations.set(key, at)
    }
    views.length = 0
  }
})

test('transferred decisions agree across the packet reason limit', () => {
  const config = reference(42)
  config.halfSeconds = 4.65 // 187 ticks. Only 186 * 22 possible reasons fit in 12 bits.
  const [compact, wide] = [186, 187].map(size => {
    const archive = new Archive()
    for (const packet of record(config, size)) {
      const transfer = packetArrays(packet).map(a => a.buffer)
      archive.append(structuredClone(packet, { transfer }))
    }
    return archive
  })
  let decisions = 0
  for (let t = wide.end; t >= 0; t--) {
    if (wide.traceTick(t) !== t) continue
    for (let i = 0; i < wide.roster.length; i++) {
      assert.deepEqual(compact.inspect(t, i), wide.inspect(t, i))
      decisions++
    }
  }
  const bytes = (a: Archive) => a.packets.reduce((sum, p) => sum + p.decisions.byteLength, 0)
  assert.equal(bytes(wide) - bytes(compact), 12 * decisions)
})

test('layout 4 reads a compact decision independently of the current writer', () => {
  const [packet] = record(reference(42), 161)
  assert.equal(packet.layout, 4)
  // After eight players with distinct kicks and sightings, the ninth player's
  // kick is 4 * (22 - 8) + 9 * 8 = 128 words from its row. The sight follows.
  const row = packet.rows[160] + 8 * 4
  const kick = row + 128
  const payload = [-0, -0, 2.5, 158, .25, 3, 4, -1, -0]
  const decisions = new Float32Array(Math.max(packet.decisions.length, kick + payload.length))
  decisions.set(packet.decisions)
  // The fixed word encodes sight 132, kick 128, reason 0xabc and action 2.
  new Uint32Array(decisions.buffer)[row + 3] = 0x8480abc2
  decisions.set(payload, kick)
  packet.decisions = decisions
  packet.reasons[0xabc] = 'close down the ball'
  const archive = new Archive()
  archive.append(structuredClone(packet, { transfer: packetArrays(packet).map(a => a.buffer) }))
  const saved = archive.inspect(160, 8)
  assert.equal(saved.action, 'chase')
  assert.equal(saved.reason, 'close down the ball')
  assert.equal(saved.chosenAt, 158)
  assert.equal(saved.swing, -0)
  assert.deepEqual(saved.aim, { x: -0, y: 2.5 })
  assert.deepEqual(saved.ball, { age: .25, x: 3, y: 4, vx: -1, vy: -0 })
})

test('a one-tick packet preserves kick and sighting offsets beyond one byte', () => {
  const config = reference(42)
  // Put the taker first. Even compact rows would put the first kick
  // 64 * 4 words away, which would wrap to the absent offset of zero.
  for (const { plan, roster, starter } of config.teams) {
    const roles = plan.roles
    for (let number = 12; number <= 32; number++) {
      roles.push({ ...roles[1], number, home: [-.7, (number - 22) / 12] })
      roster.push({ ...roster[1], number })
    }
    roles.unshift(...roles.splice(roles.findIndex(p => p.number === starter), 1))
  }
  const views: Belief[] = []
  const [opening] = match(config, { observe(view) { views.push(view) } })
  const intent = opening.frame.intents[0], ball = views[0].ball
  assert(intent.aim && ball)

  const [packet] = record(config, 1)
  // The integer view must start at the same byte as the decision view.
  const shifted = new Float32Array(packet.decisions.length + 1).subarray(1)
  shifted.set(packet.decisions)
  packet.decisions = shifted
  const archive = new Archive()
  archive.append(structuredClone(packet, { transfer: packetArrays(packet).map(a => a.buffer) }))
  const saved = archive.inspect(0, 0)
  assert.equal(saved.action, intent.action)
  assert.equal(saved.reason, intent.reason)
  assert.equal(saved.chosenAt, intent.chosenAt)
  assert.equal(saved.swing, Math.fround(intent.swing))
  assert.deepEqual(saved.aim, { x: Math.fround(intent.aim.x), y: Math.fround(intent.aim.y) })
  assert.deepEqual(saved.ball, {
    age: Math.fround(ball.age), x: Math.fround(ball.x), y: Math.fround(ball.y),
    vx: Math.fround(ball.vx), vy: Math.fround(ball.vy),
  })
})

test('a keeper sees only their last recorded estimate with elapsed time, including after a seek', () => {
  const config = reference(83167)
  config.halfSeconds = 1.05 // ends change between two 5 Hz traces
  const archive = new Archive()
  for (const data of record(config, 3)) archive.append(data)
  for (const tick of [0, 3, 4, 19, 20, 21, 23, 24, 3]) {
    const frame = archive.frame(tick)
    for (const [index, seen] of frame.beliefs.entries()) {
      const trace = archive.inspect(tick, index)
      if (!seen.self.keeper || (tick >= 21 && trace.tick < 21) || !trace.ball) {
        assert.equal(seen.ball, undefined)
      } else {
        assert.deepEqual(seen.ball, { ...trace.ball, age: trace.ball.age + (tick - trace.tick) / 20 })
      }
    }
  }
})

test('transferred tracks preserve fresh, missing and remembered players in roster order', () => {
  for (const variant of ['standard', 'pair', 'narrow']) {
    const config = reference(83167)
    config.halfSeconds = variant === 'narrow' ? 6 : 3.05
    // With two players even one older sighting makes a dense trace as small.
    if (variant === 'pair') for (const team of config.teams) {
      team.plan.roles = team.plan.roles.filter(p => p.number === team.starter)
      team.roster = team.roster.filter(p => p.number === team.starter)
    }
    // Narrow vision at speed leaves enough older sightings to overflow a byte offset.
    if (variant === 'narrow') for (const team of config.teams) for (const p of team.roster) {
      p.physical = { speed: 9 }
      p.peripheral = .95
    }
    const views: Belief['others'][] = []
    const expected = [...match(config, { observe(view) { views.push(view.others) } })]
    const archive = new Archive()
    let bytes = 0, traces = 0
    for (const packet of record(config, 7)) {
      bytes += packet.ages.byteLength
      const transfer = packetArrays(packet).map(a => a.buffer)
      archive.append(structuredClone(packet, { transfer }))
    }
    const n = archive.roster.length
    let overflow = false
    for (const { frame } of expected.toReversed()) {
      const at = archive.traceTick(frame.tick)
      if (at === frame.tick) traces++
      let offset = 0
      for (let i = 0; i < n; i++) {
        const others = views[at * n + i]
        const older = others.filter(p => p.age > 1 / TICK_HZ).length
        if (offset > 255 && older) overflow = true
        offset += older
        const seen = new Map(others.map(p => [p.id, p.age]))
        const tracks = archive.roster.filter(p => seen.has(p.id)).map(p => ({ ...p, age: seen.get(p.id) }))
        assert.deepEqual(archive.inspect(frame.tick, i).tracks, tracks)
      }
    }
    assert(bytes <= traces * n * n)
    if (variant === 'standard') assert(bytes < traces * n * n / 2)
    if (variant === 'narrow') assert(overflow, 'an observer must read older ages beyond offset 255')
  }
})

test('the final interval survives the cut without a second decision or a sprint across the field', () => {
  const config = reference(42)
  config.halfSeconds = 1.45
  const cut = config.halfSeconds * TICK_HZ
  const seen: string[] = []
  const prefix = [...match(config, { seconds: config.halfSeconds })].at(-1)!
  const full = [...match(config, { observe(view) {
    if (view.tick === cut) seen.push(view.self.id)
  } })]
  const kickoff = full[cut]
  assert.equal(kickoff.period, 2)
  assert.deepEqual(seen, kickoff.frame.players.map(p => p.id))
  assert.deepEqual(prefix, kickoff)
  const strike = kickoff.events.find(e => e.kind === 'strike')
  assert(strike && strike.time > (cut - 1) / TICK_HZ)
  for (const size of [4, 37, 200]) {
    const archive = new Archive()
    for (const packet of record(config, size)) archive.append(structuredClone(packet))
    const before = strip(archive, config, cut - .2)
    const after = strip(archive, config, cut)
    assert.equal(before.limit, cut)
    assert.equal(before.last, cut)
    assert(before.impacts.events.some(e => e.time === strike.time && e.kind === 'strike'))
    assert(!before.impacts.events.some(e => e.kind === 'restart' && e.time === config.halfSeconds))
    assert.equal(after.first, cut)
    assert.deepEqual(after.impacts.events.filter(e => !e.time).map(e => e.restart), ['kickoff'])
    const end = before.frames.at(-1)!
    assert(Math.hypot(end.ball.x, end.ball.y) > .01)
    assert(Math.hypot(after.frames[0].ball.x, after.frames[0].ball.y) === 0)
    for (const [i, p] of end.players.entries()) {
      const prev = before.frames.at(-2)!.players[i]
      assert(Math.hypot(p.x - prev.x, p.y - prev.y) < 1)
    }
  }
})

test('a final interval goal keeps its crossing at full time and only halftime starts the next period', () => {
  for (const home of [1, -1] as const) {
    // Leave the goal open on a short pitch. The kickoff can cross just
    // before the whistle so the restart would be due on the last tick.
    const game = reference(83167)
    game.homeDirection = home
    game.pitch = { ...game.pitch, length: 40 }
    for (const team of game.teams) {
      team.plan.roles = team.plan.roles.filter(p => p.number === team.starter)
      team.roster = team.roster.filter(p => p.number === team.starter)
      team.plan.roles[0].home = [-.8, .75]
    }
    game.halfSeconds = 3.4
    const tape = [...match(game)]
    const half = tape[game.halfSeconds * TICK_HZ]
    const end = tape.at(-1)!
    assert(half.halfEnd)
    for (const [sample, ball] of [[half, half.halfEnd.ball], [end, end.frame.ball]] as const) {
      const goal = sample.events.find(e => e.kind === 'goal')
      assert(goal, 'fixture must have a crossing during the last tick')
      assert.equal(ball.x, goal.position.x)
      assert.equal(ball.y, goal.position.y)
    }
    assert.deepEqual(half.events.map(e => e.kind), ['goal', 'restart'])
    assert.deepEqual(end.events.map(e => e.kind), ['goal'])
    assert.equal(end.frame.restart, undefined)
    const playback = new Playback(game)
    for (const packet of record(game, 17)) playback.append(packet)
    assert.deepEqual(playback.goals, [half, end].map(sample => ({ tick: sample.frame.tick, event: sample.events[0] })))
    playback.ballX = () => assert.fail('Switching to Behind goal should not scan the completed match')
    assert.equal(playback.behind(playback.end), Math.sign(end.frame.ball.x))
    // Stopping a recording at that instant must not end a longer half.
    game.halfSeconds = 4
    const prefix = [...match(game, { seconds: half.frame.tick / TICK_HZ })].at(-1)!
    assert.equal(prefix.frame.restart?.kind, 'kickoff')
    assert.deepEqual(prefix, [...match(game)][prefix.frame.tick])
  }
})

test('ball panels follow recorded spin, including fast rolls, stops and reverse seeks', () => {
  const game = reference(83167)
  game.halfSeconds = 4
  const tape = (size: number) => {
    const archive = new Archive()
    for (const packet of record(game, size)) archive.append(packet)
    return archive
  }
  const a = tape(13), b = tape(41)
  const first = ballOrientation(a), second = ballOrientation(b)
  for (const _ of a.packets) first.prepareNext()
  const qa = new Quaternion(), qb = new Quaternion()
  const turns = a.packets.flatMap(p => Array.from(p.turns))
  assert.deepEqual(turns, b.packets.flatMap(p => Array.from(p.turns)))
  assert(turns.some(n => Math.abs(n) > .01))
  for (const tick of [0, 28.5, 41, 79.99, 80, 160, 12.9, 41, 1])
    assert.deepEqual(first(tick, qa), second(tick, qb))

  // A turn of 270 degrees in one decision must not play as -90.
  // A roll towards +X tips the top of the ball towards +X in the viewer.
  const test = tape(2)
  for (const p of test.packets) p.turns.fill(0)
  const start = test.packets[0].turns
  for (let i = 0; i < substeps; i++) start[i * 3 + 1] = 1.5 * Math.PI / substeps
  const sample = ballOrientation(test)
  const top = (t: number) => new Vector3(0, 1, 0).applyQuaternion(sample(t, qa))
  assert(top(1 / 3).x > .999)
  assert(top(1).x < -.999)
  assert(top(80).distanceTo(top(1)) < 1e-6, 'translation alone cannot spin a sliding ball')
  assert(top(0).y > .999)
})

test('a paused replay only reads spin through the packet being viewed', () => {
  const game = reference(42)
  game.halfSeconds = 1
  const archive = new Archive(), sample = ballOrientation(archive), q = new Quaternion()
  const reads = new Set<number>()
  for (const packet of record(game, 10)) {
    archive.append({
      ...packet,
      get turns() {
        reads.add(packet.first)
        return packet.turns
      },
    })
    if (packet.first === 0) sample(0, q)
  }
  reads.clear() // Appending also reads the buffer sizes.
  sample(1, q)
  assert.equal(reads.size, 0)
  sample(20.5, q)
  assert.deepEqual([...reads], [10, 20])
  reads.clear()
  sample(0, q)
  assert.equal(reads.size, 0)
  sample(archive.end, q)
  assert.deepEqual([...reads], [30, 40])
})

test('preparing spin advances one packet and shares the lazy seek history', () => {
  const game = reference(83168)
  game.halfSeconds = 1
  const archive = new Archive(), sample = ballOrientation(archive), q = new Quaternion()
  const reads = new Set<number>()
  for (const packet of record(game, 10)) {
    if (packet.first === 0) {
      // A tiny positive turn about X rounds to negative zero in the draw cache.
      packet.turns.fill(0)
      packet.turns[0] = 2 ** -149
    }
    archive.append({ ...packet, get turns() { reads.add(packet.first); return packet.turns } })
  }
  reads.clear()
  sample.prepareNext()
  assert.deepEqual([...reads], [0])
  reads.clear()
  assert(Object.is(sample(10, q).x, -0))
  assert.deepEqual([...reads], [10])
  reads.clear()
  sample.prepareNext()
  sample(20, q)
  sample(0, q)
  assert.deepEqual([...reads], [20])
  reads.clear()
  sample(archive.end, q)
  sample.prepareNext()
  assert.deepEqual([...reads], [30, 40])

  // A completed viewer recording can draw its last tick without replaying the turns.
  const playback = new Playback(game)
  for (const packet of archive.packets) playback.append(packet)
  reads.clear()
  assert.deepEqual(playback.orient(playback.end, new Quaternion()), q)
  assert.equal(reads.size, 0)
})

test('transfers preserve boot poses, contact decisions and earlier aims', () => {
  const config = reference(42)
  config.halfSeconds = 9.45
  const expected = [...match(config)]
  const archive = new Archive()
  let bytes = 0, bootBytes = 0
  for (const data of record(config, 7)) {
    const transfer = packetArrays(data).map(array => array.buffer)
    const received = structuredClone(data, { transfer })
    for (const field of Object.values(data)) if (ArrayBuffer.isView(field)) assert.equal(field.byteLength, 0)
    for (const field of Object.values(received)) if (ArrayBuffer.isView(field)) bytes += field.buffer.byteLength
    bootBytes += received.bootIndex.byteLength + received.bootValues.byteLength
    archive.append(received)
  }
  assert.equal(archive.bytes, bytes)
  // The index and payload together should beat dense swing storage alone.
  assert(bootBytes < expected.length * archive.roster.length * Float32Array.BYTES_PER_ELEMENT)
  let between = 0, choices = 0
  const plants = new Set<number>()
  // Seek backwards across packet boundaries and partially filled mask words.
  for (const { frame, events } of expected.toReversed()) {
    const picture = archive.frame(frame.tick)
    for (const [index, boot] of frame.boots.entries()) {
      const replay = picture.boots[index]
      plants.add(replay.plant)
      assert.equal(replay.x, Math.fround(boot.x))
      assert.equal(replay.y, Math.fround(boot.y))
      assert.equal(replay.plant, boot.plant)
      assert.equal(replay.phase, Math.fround(boot.phase))
      assert.equal(replay.swing, Math.fround(boot.swing))
    }
    for (const event of events) {
      if (event.kind !== 'touch' && event.kind !== 'strike') continue
      const from = frame.tick - 1
      const i = frame.players.findIndex(p => p.id === event.player)
      const plan = expected[from].frame.intents[i]
      const saved = archive.inspect(from, i)
      assert.equal(saved.tick, from)
      assert.equal(event.decisionTick, from)
      assert.equal(saved.action, event.action)
      assert.equal(saved.reason, plan.reason)
      assert.equal(saved.swing, Math.fround(plan.swing))
      if (from % 4) between++
      if (plan.swing) {
        assert(saved.chosenAt !== undefined && saved.chosenAt <= from)
        const choice = archive.inspect(saved.chosenAt, i)
        assert.equal(choice.tick, saved.chosenAt)
        assert(choice.aim)
        assert.deepEqual(choice.aim, saved.aim)
        if (saved.chosenAt < from) choices++
      }
    }
  }
  assert(between && choices)
  assert.deepEqual(plants, new Set([-1, 0, 1]))
})

test('boot corrections and simultaneous swings keep roster order across replay masks', () => {
  const config = reference(42)
  const [packet] = record(config, 3)
  // With 22 players, slots 9 and 10 on tick 1 are samples 31 and 32.
  // The low nibble is x. A 7 predicts exactly and 15 consumes a stored float.
  const high = 1 << 31
  const same = 0x77777777
  packet.bootIndex.set([
    0, 1, 6, // Payload offsets for the three ticks.
    high, high | 1, high | 1, // Plant, sign and swing for samples 0-31.
    same, same, same, same, same, same, same, 0xff777777,
    1, 0, 1, // Samples 32-63. Only y is explicit at 32.
    0x777777f7, same, same, same, same, same, same, same,
    0, 0, 2, // Samples 64-65. Only x is explicit at 65.
    0x77777f77, 0, 0, 0, 0, 0, 0, 0,
  ])
  const max = (2 - 2 ** -23) * 2 ** 127
  packet.bootValues = Float32Array.of(-0, -0, max, 2.7, -max, 6.5, 2 ** -149, 4)
  const archive = new Archive()
  assert.throws(() => archive.append({ ...packet, bootValues: packet.bootValues.slice(0, -1) }), /recording/)
  assert.throws(() => archive.append({ ...packet, bootIndex: packet.bootIndex.with(13, same) }), /recording/)
  assert.deepEqual(archive, new Archive())
  archive.append(structuredClone(packet, { transfer: packetArrays(packet).map(a => a.buffer) }))
  assert.equal(archive.frame(2).boots[21].x, 2 ** -149)
  const middle = archive.frame(1).boots
  assert.equal(middle[9].x, -0)
  assert.equal(middle[9].y, max)
  assert.equal(middle[10].y, -max)
  const { reel } = strip(archive, config, 1)
  const boots = (at: number) => reel.pose(at).boots.map(b => [b.plant, b.swing])
  assert.deepEqual(boots(2)[21], [0, 4])
  assert.deepEqual(boots(1.5).slice(8, 12), [[0, 0], [-1, Math.fround(2.7)], [1, 6.5], [0, 0]])
  assert.deepEqual(boots(0)[0], [-0, -0])
})

test('a single tick needs no payload for signed corrections through both limits', () => {
  const [packet] = record(reference(42), 1)
  // Facing zero gives predictions of +1 and -1 after Float32 rounding.
  packet.poses.set([.6, -1, 0], 6)
  packet.poses.set([.6, -1, 0], 13)
  packet.bootIndex.fill(0)
  packet.bootIndex[4] = 0x680e // +7, -7, +1, -1 in bit order
  packet.bootValues = new Float32Array()
  const archive = new Archive()
  archive.append(structuredClone(packet, { transfer: packetArrays(packet).map(a => a.buffer) }))
  const [a, b] = archive.frame(0).boots
  assert.deepEqual([a.x, a.y], [1 + 7 * 2 ** -23, -1 + 7 * 2 ** -24])
  assert.deepEqual([b.x, b.y], [1 + 2 ** -23, -1 + 2 ** -24])
})

test('a live strip expires before a later packet can change the shot on a repeat seek', () => {
  const config = reference(83167)
  const archive = new Archive()
  const game = record(config, 100)
  const append = () => {
    const next = game.next()
    assert(!next.done)
    archive.append(next.value)
  }
  append()
  const live = strip(archive, config, 59)
  assert.equal(live.last, 99)
  append()
  // The viewer can play through 59 before this packet arrives. Its
  // lookahead must be present when we approach 99, even without a seek.
  const tick = 98
  const replay = strip(archive, config, tick)
  const continued = tick >= live.limit ? strip(archive, config, tick) : live
  assert.equal(continued.last, replay.last)
  assert(continued.last >= tick + 2 * TICK_HZ)
})
