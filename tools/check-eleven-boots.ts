// Node 24+ from the repo root: node tools/check-eleven-boots.ts --seed 83167 [--all]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { PerspectiveCamera, SkinnedMesh, Vector3 } from 'three'
import { gaps } from '../research/contact/surface.ts'
import { matchPlayers, skyAndRed } from '../src/body/match.ts'
import { match, reference } from '../src/eleven/match.ts'
import { Archive, record } from '../src/eleven/recording.ts'
import { strip } from '../src/eleven-view/presentation.ts'
import { DT, RADIUS } from '../src/physics/types.ts'
import { bootHeight } from '../src/small-match/ankle.ts'
import { contactDistance, type MatchEvent, type MatchFrame, type Point } from '../src/small-match/model.ts'
import { TICK_HZ } from '../src/types.ts'

const { values } = parseArgs({ options: { seed: { type: 'string', multiple: true }, all: { type: 'boolean' } } })
const examples = <T>(ranked: T[]) => values.all ? ranked : ranked.slice(0, 1)

// Only texture painting is inert. Load the same fitted actions, rigs, skin and contact adapter.
globalThis.fetch = async url => {
  assert.equal(url, '/motion/actions.bin')
  return new Response(readFileSync('public/motion/actions.bin'))
}
Object.assign(globalThis, { document: { createElement(tag: string) {
  assert.equal(tag, 'canvas')
  return { getContext: () => ({ fillRect() {}, fillText() {} }) }
} } })
const cast = await matchPlayers(skyAndRed)
const camera = new PerspectiveCamera()
const seconds = 300, end = seconds * TICK_HZ, steps = Math.round(1 / (DT * TICK_HZ))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const mm = (m: number) => +(1000 * m).toFixed(3)
const tickOf = (e: MatchEvent) => e.time * TICK_HZ

// An intent can persist through a pause in loading. Wait for both the request and
// the motor to return to zero. Require full preparation, approach and separation
// without an impulse or cut. A control label does not move the ball.
function misses(frames: Iterable<MatchFrame>, events: MatchEvent[]) {
  const attempts = []
  const runs: MatchFrame[][] = []
  for (const f of frames) {
    for (const [i, player] of f.players.entries()) {
      const run = runs[i] ??= []
      if (f.intents[i].swing || f.boots[i].swing) {
        run.push(f)
        continue
      }
      if (!run.length) continue
      runs[i] = []
      run.push(f) // Include the first frame back at rest.
      const from = run[0].tick, to = f.tick
      const request = run[0].intents[i]
      if (!request.swing || (request.action !== 'pass' && request.action !== 'shoot')) continue
      if (run.some(s => {
        const cmd = s.intents[i]
        return s.restart || (cmd.swing > 0 && (cmd.action !== request.action || cmd.swing !== request.swing))
      })) continue
      const loaded = run.find(s => s.boots[i].swing === request.swing && s.boots[i].plant)
      if (!loaded) continue
      if (events.some(e => e.kind !== 'control' && tickOf(e) >= from - 1 && tickOf(e) <= to + 1)) continue
      const gap = (s: MatchFrame) => distance(s.ball, s.boots[i]) - contactDistance
      const closest = run.reduce((a,b) => gap(a) <= gap(b) ? a : b)
      const b = closest.boots[i]
      if (closest.tick < loaded.tick || !b.plant || !b.swing || closest.ball.z > bootHeight || gap(closest) <= 0) continue
      attempts.push({ i, player: player.id, tick: closest.tick, from, to, action: request.action,
        loaded: loaded.tick, preparedMps: loaded.boots[i].swing, gap: gap(closest) })
    }
  }
  return attempts.sort((a,b) => a.gap - b.gap || a.i - b.i)
}

// The rig maps negative plant to positive bind X. Track the same stud vertices
// within 3 mm of the turf (body test tolerance), never a changing lowest point.
function grounded(mesh: SkinnedMesh, plant: number) {
  const studs = new Map<number, Vector3>()
  const bind = mesh.geometry.attributes.position
  let tips = 0
  for (let i = 0; i < bind.count; i++) {
    if (bind.getY(i) >= .001 || bind.getX(i) * plant >= 0) continue
    tips++
    const p = mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld)
    if (Math.abs(p.y) <= .003) studs.set(i, p)
  }
  assert(!plant || tips > 0, 'No stud vertices on the recorded support side')
  return { studs, flat: tips > 0 && tips === studs.size }
}

type Sample = ReturnType<typeof grounded> & { tick: number, plant: number }

// Stay within the recorded support run around the event or closest approach.
// A lift ends that stud's measurement, even if the motor still reports support.
function drift(window: Sample[], at: number, flatOnly: boolean) {
  const plant = window[at].plant
  let first = at
  while (window[first-1]?.plant === plant) first--
  let worst: { mm: number, from: number, to: number } | null = null
  const anchors = new Map<number, { tick: number, point: Vector3 }>()
  for (let j = first; window[j]?.plant === plant; j++) {
    const { tick, studs, flat } = window[j]
    if (flatOnly && !flat) {
      anchors.clear()
      continue
    }
    for (const v of anchors.keys()) if (!studs.has(v)) anchors.delete(v)
    for (const [v, point] of studs) {
      const start = anchors.get(v)
      if (!start) anchors.set(v, { tick, point })
      else {
        const d = mm(Math.hypot(point.x - start.point.x, point.z - start.point.z))
        if (!worst || d >= worst.mm) worst = { mm: d, from: start.tick, to: tick }
      }
    }
  }
  return worst
}

function audit(value: string) {
  const seed = Number(value)
  assert(value.trim() && Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Expected an unsigned 32-bit seed')
  const config = reference(seed), archive = new Archive()
  for (const packet of record(config)) {
    archive.append(packet)
    if (archive.end >= end + 2 * TICK_HZ) break // retain strip lookahead
  }
  // The compressed trace skips three out of four commands. Check a complete
  // decision stream against the recording instead of carrying a stale intent.
  const hits = archive.events.filter(e => (e.kind === 'strike' || e.kind === 'touch') && tickOf(e) < end)
  const passTicks = new Set<number>()
  for (const e of hits) if (e.kind === 'strike' && e.action === 'pass') {
    const k = Math.floor(tickOf(e))
    passTicks.add(k - 1)
    passTicks.add(k)
  }
  const frames = new Map<number, MatchFrame>()
  function* liveFrames() {
    const events: MatchEvent[] = []
    for (const sample of match(config, { seconds: archive.end / TICK_HZ })) {
      events.push(...sample.events)
      const f = sample.frame
      if (passTicks.has(f.tick)) frames.set(f.tick, f)
      if (f.tick <= end) yield f
    }
    // Drain the strip lookahead too, even after the last candidate.
    assert.deepEqual(events, archive.events)
  }
  const attempts = misses(liveFrames(), archive.events)
  assert.equal(new Set(archive.roster.map(p => p.id)).size, 22)
  let current: ReturnType<typeof strip> | undefined
  function sample(tick: number, player: string) {
    if (!current || tick < current.block || tick >= current.limit) {
      current = strip(archive, config, tick)
      cast.prepare(current.frames, false, current.impacts)
    }
    const pose = current.reel.pose(tick - current.first)
    const i = archive.roster.findIndex(p => p.id === player)
    const p = pose.players[i], boot = pose.boots[i], ball = { ...pose.ball }
    assert.equal(p.id, player)
    cast.update(pose, camera, 800, true) // force close geometry for every player
    const mesh = cast.group.children[i]
    assert(mesh instanceof SkinnedMesh)
    assert.deepEqual(mesh.position.toArray(), [p.x, 0, p.y])
    assert.deepEqual(pose.ball, ball)
    const shoes = gaps(mesh, ball)
    const visible = Math.min(...shoes.map(shoe => shoe.visible))
    assert(Number.isFinite(visible) && shoes.every(shoe => Number.isFinite(shoe.low)))
    return { tick, ball, visible, plant: boot.plant, ...grounded(mesh, boot.plant),
      soleMm: boot.plant ? mm(shoes[boot.plant < 0 ? 0 : 1].low) : null,
      effective: distance(boot, ball) - contactDistance }
  }

  function measure(player: string, tick: number, from: number, to: number, event?: MatchEvent) {
    const before = Math.round((tick - from) * steps), after = Math.round((to - tick) * steps)
    const window = Array.from({ length: before + after + 1 }, (_, j) => sample(tick + (j - before) / steps, player))
    const at = window[before]
    if (event) assert(distance(at.ball, event.position) < 1e-5, 'Ball left the event at tick ' + tick)
    const again = sample(tick, player)
    assert(Math.abs(again.visible - at.visible) < 1e-6, 'Reverse seek changed the boot gap')
    assert.deepEqual(again.studs, at.studs)
    const min = window.reduce((a,b) => a.visible <= b.visible ? a : b)
    return { player, tick, visibleMm: mm(at.visible), replayDiscMm: mm(at.effective),
      ...(!event && { minVisibleMm: mm(min.visible), minTick: min.tick }),
      support: at.plant, soleMm: at.soleMm, flatAtTick: at.flat,
      drift: drift(window, before, true), includingRoll: drift(window, before, false) }
  }

  const passes = hits.flatMap(e => {
    if (e.kind !== 'strike' || e.action !== 'pass') return []
    const k = Math.floor(tickOf(e)), a = frames.get(k - 1), b = frames.get(k)!
    if (!a || a.restart || b.restart) return []
    const i = b.players.findIndex(p => p.id === e.player)
    const runnerMps = distance(a.players[i], b.players[i]) * TICK_HZ
    const ballMps = distance(a.ball, b.ball) * TICK_HZ
    return runnerMps > 0 && ballMps > 0 ? [{ e, runnerMps, ballMps }] : []
  }).sort((a,b) => b.runnerMps - a.runnerMps)
  const contests = hits.slice(1).flatMap((e,i) => {
    const prior = hits[i], dt = e.time - prior.time
    return prior.team !== e.team && dt <= 1 / TICK_HZ ? [{ prior, e, dt }] : []
  }).sort((a,b) => a.dt - b.dt)
  if (!passes.length || !contests.length || !attempts.length) {
    console.error('Incomplete coverage for seed ' + seed + '. See candidate counts.')
    process.exitCode = 1
  }
  function contact(e: MatchEvent) {
    const tick = tickOf(e), span = .15 * TICK_HZ
    return { event: archive.events.indexOf(e), kind: e.kind, action: e.action,
      ...measure(e.player!, tick, tick - span, tick + span, e) }
  }
  return { seed, candidates: { movingPasses: passes.length, misses: attempts.length, contests: contests.length },
    movingPasses: examples(passes).map(({ e, runnerMps, ballMps }) => ({ runnerMps, ballMps, ...contact(e) })),
    misses: examples(attempts).map(({ action, from, loaded, to, preparedMps, player, tick }) =>
      ({ action, from, loaded, to, preparedMps, ...measure(player, tick, from, to) })),
    contests: examples(contests).map(({ dt, prior, e }) => ({ apartMs: dt * 1000, contacts: [contact(prior), contact(e)] })),
  }
}

console.log(JSON.stringify({
  seconds, tickHz: TICK_HZ, poseHz: steps * TICK_HZ, radiusMm: mm(RADIUS),
  selection: values.all ? 'All eligible examples in ranked order.' : 'First of each kind. Use --all for every candidate.',
  visibleMm: 'Nearest triangle on either close-detail boot to the displayed sphere. Negative means overlap. Ball height is interpolated.',
  replayDiscMm: 'Replay XY distance minus ' + mm(contactDistance) + ' mm. Substep boot paths and physical contact side are unknown.',
  support: 'Recorded support code at the preceding whole tick, zero in flight. soleMm is the lowest point of that rendered shoe.',
  movingPass: 'Fastest open-play passer with both runner and ball moving in the preceding full tick.',
  miss: 'Closest supported approach at 20 Hz after full preparation. No impulse from one tick before request through one tick after recovery. No miss event exists.',
  contest: 'Closest consecutive opposing impulses within one tick. Event indices start at zero.',
  drift: 'Max horizontal stud displacement while all tips stay within 3 mm of turf during one support. Null if unavailable.',
  includingRoll: 'Same metric per continuously grounded tip, allowing a partial lift. Windows span +/-150 ms or the full miss attempt.',
  runs: (values.seed ?? [String(reference().seed)]).map(audit),
}, (_, n) => typeof n === 'number' ? +n.toFixed(6) : n, 2))
