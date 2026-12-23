// Node 24+, run from repo root. Exercise the production archive, interpolation,
// rig and contact solver. Hook the pose boundary for observation only.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { PerspectiveCamera, Vector3 } from 'three'
import assert from 'node:assert/strict'
const mode = process.argv[2] ?? 'base',
  seed = Number(process.argv[3] ?? 83167),
  seconds = Number(process.argv[4] ?? 90)
assert(['base', 'flip', 'blend', 'partial', 'warp', 'final'].includes(mode))
const folder = 'artifacts/foundation/'
const base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
if (mode === 'base' || mode === 'flip')
  registerHooks({
    load(url, context, next) {
      if (/\/src\/body\/(animation|match|controller|movement)\.ts$/.test(url)) {
        let source = execFileSync('git', ['show', base + ':src/body/' + url.split('/').pop()], {
          encoding: 'utf8',
        })
        if (mode === 'flip')
          source = source.replace(
            'boot.phase/(2*Math.PI)+middle',
            '(k.cycles<0?-1:1)*boot.phase/(2*Math.PI)+middle',
          )
        return { format: 'module-typescript', source, shortCircuit: true }
      }
      return next(url, context)
    },
  })
if (['blend', 'partial', 'warp'].includes(mode))
  registerHooks({
    load(url, ctx, next) {
      if (!url.endsWith('/src/body/match.ts')) return next(url, ctx)
      let source = readFileSync(new URL(url), 'utf8')
      assert(source.includes('.8*MathUtils.smoothstep') && source.includes('.12*Math.sin(2*boot.phase)'))
      if (mode !== 'partial') source = source.replace('.8*MathUtils.smoothstep', 'MathUtils.smoothstep')
      if (mode !== 'warp') source = source.replace('-.12*Math.sin(2*boot.phase)', '')
      return { format: 'module-typescript', source, shortCircuit: true }
    },
  })
const { matchPlayers, skyAndRed } = await import('../../src/body/match.ts')
const { Animator } = await import('../../src/body/animation.ts')
const { reference } = await import('../../src/eleven/match.ts')
const { record, Archive } = await import('../../src/eleven/recording.ts')
const { strip } = await import('../../src/eleven-view/presentation.ts')
const { gaps } = await import('../contact/surface.ts')
const { sampleBoots } = await import('../../src/body/controller.ts')
const { loadMovements } = await import('../../src/body/movement.ts')
const { leftFooted } = await import('../../src/body/contacts.ts')
const { soleHeight } = await import('../../src/body/boots.ts')
globalThis.fetch = async (url) => new Response(readFileSync('public' + url))
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) }
const cast = await matchPlayers(skyAndRed),
  camera = new PerspectiveCamera(),
  motion = await loadMovements(),
  mirror = leftFooted(motion)
if (process.argv.includes('--drills')) {
  const { drills } = await import('./drills.mjs')
  writeFileSync(folder + mode + '-drills.json', JSON.stringify(drills(cast, camera), null, 2))
  process.exit(0)
}
const archive = new Archive(),
  config = reference(seed),
  digest = createHash('sha256'),
  end = seconds * 20
if (process.argv.includes('--swap')) {
  // Change the perception of the lineup rather than merely changing the RNG.
  config.opening = config.opening ? 0 : 1
  const roster = config.teams[0].roster
  ;[roster[2].lead, roster[8].lead] = [roster[8].lead, roster[2].lead]
}
const start = performance.now()
for (const packet of record(config)) {
  archive.append(packet)
  digest.update(packet.poses).update(JSON.stringify(packet.events))
  if (archive.end >= end + 40) break
}
const simMs = performance.now() - start
const { abs, hypot, min, max, cos, sin } = Math
const groups = {},
  history = [],
  log = [],
  times = []
function add(group, name, n) {
  assert(Number.isFinite(n))
  ;((groups[group] ??= {})[name] ??= []).push(n)
}
const original = Animator.prototype.pose
let snapshot,
  frame,
  i,
  tick,
  event = false
Animator.prototype.pose = function (p, ball, left) {
  const n = i++,
    runner = frame.players[n],
    boot = frame.boots[n]
  const raw = sampleBoots(left ? mirror : motion, p, false)
  const change = max(
    ...raw.map((b, k) => hypot(b.ankle.x - p.boots[k].ankle.x, b.ankle.y - p.boots[k].ankle.y)),
  )
  original.call(this, p, ball, left)
  if (event) return
  const v = runner.vx === undefined ? snapshot.players[n] : runner
  const dot = (v.vx * cos(p.facing) + v.vy * sin(p.facing)) / (p.speed || 1)
  const group =
    (p.contact?.weight ?? 0) > 0.5
      ? 'impact'
      : p.speed < 1
        ? 'slow'
        : dot < -0.7
          ? 'back'
          : dot > 0.7
            ? 'forward'
            : 'side'
  const metric = (k, x) => add(group, k, x)
  metric('targetCm', change * 100)
  metric('over30', +(change > 0.3))
  const j = this.joints,
    prev = history[n],
    pos = (b) => new Vector3().setFromMatrixPosition(b.matrixWorld)
  const hip = pos(j.Hips),
    q = this.mesh.skeleton.bones.map((b) => b.quaternion.clone())
  const now = { q, hip, plant: boot.plant, feet: [], group }
  if (prev) {
    const angles = q.map((a, k) => (a.angleTo(prev.q[k]) * 180) / Math.PI)
    metric('jointDeg', max(...angles))
    now.rate = angles.map((x) => x * 20)
    if (prev.rate) {
      now.acc = now.rate.map((r, k) => (r - prev.rate[k]) * 20)
      metric('angleSpeedAccel', max(...now.acc.map(abs)))
      if (prev.acc) metric('angleSpeedJerk', max(...now.acc.map((a, k) => abs(a - prev.acc[k]) * 20)))
    }
    if (prev.group !== group) add('transition', 'jointDeg', max(...angles))
    now.v = hip.clone().sub(prev.hip).multiplyScalar(20)
    if (prev.v) {
      now.a = now.v.clone().sub(prev.v).multiplyScalar(20)
      if (prev.a) metric('hipJerk', now.a.distanceTo(prev.a) * 20)
    }
    metric('chestDeg', (j.Spine2.quaternion.angleTo(prev.chest) * 180) / Math.PI)
  }
  now.chest = j.Spine2.quaternion.clone()
  for (const [k, s] of ['Left', 'Right'].entries()) {
    const foot = j[s + 'Foot'],
      toe = j[s + 'ToeBase'],
      low = soleHeight(s, foot, toe),
      ankle = pos(foot)
    const sole = new Vector3(0, -0.09, 0.04).applyMatrix4(foot.matrixWorld)
    const a = p.boots[k].ankle
    const bend = pos(j[s + 'UpLeg'])
      .sub(pos(j[s + 'Leg']))
      .angleTo(ankle.clone().sub(pos(j[s + 'Leg'])))

    metric('straight', +(bend > Math.PI - 0.06))
    metric('residualCm', 100 * hypot(a.x - ankle.x, a.y - ankle.z))
    metric('sinkMm', 1000 * max(0, -low))
    const upper = j[s + 'UpLeg'],
      knee = j[s + 'Leg']
    metric(
      'reach',
      +(
        hypot(
          pos(upper).x - a.x,
          pos(upper).z - a.y,
          pos(upper).y - (ankle.y + p.boots[k].clearance - low),
        ) >
        knee.position.length() + foot.position.length() + 0.001
      ),
    )
    now.feet.push({ low, sole })
    if (boot.plant === (k ? 1 : -1)) {
      metric('supportHigh', +(low > 0.03))
      metric('hipToFootCm', 100 * hypot(hip.x - sole.x, hip.z - sole.z))
      if (prev?.plant === boot.plant && low < 0.01 && prev.feet[k].low < 0.01) {
        const b = prev.feet[k].sole
        metric('slip', hypot(b.x - sole.x, b.z - sole.z) * 20)
      }
    }
  }
  history[n] = now
  if (group === 'back') log.push([tick, n, change])
}
let current
function draw(at, exact = false) {
  if (!current || at < current.block || at >= current.limit) {
    current = strip(archive, config, at)
    cast.prepare(current.frames, false, current.impacts)
  }
  tick = at
  if (!exact) snapshot = archive.frame(at)
  frame = current.reel.pose(at - current.first)
  i = 0
  event = exact
  const t = performance.now()
  cast.update(frame, camera, 800, true)
  if (!exact) times.push(performance.now() - t)
}
if (process.argv.includes('--film')) {
  const source = (m) => JSON.parse(readFileSync(folder + m + seed + '.back'))
  const runs = [],
    lastRun = new Map()
  const originalBack = source('base'),
    updated = source('final')
  for (const [i, [t, n, d]] of originalBack.entries()) {
    assert.deepEqual(updated[i].slice(0, 2), [t, n])
    let run = lastRun.get(n)
    if (!run || run.end + 1 !== t) {
      run = { n, from: t, end: t, delta: 0 }
      runs.push(run)
      lastRun.set(n, run)
    }
    run.end = t
    run.delta += updated[i][2] - d
  }
  const duration = (r) => r.end - r.from + 1
  const longest = runs.sort((a, b) => duration(b) - duration(a))[0]
  const worst = originalBack
    .map(([t, n, d], i) => ({ n, from: t, end: t, delta: updated[i][2] - d }))
    .sort((a, b) => b.delta - a.delta)[0]
  const strike = archive.events.find((e) => e.kind === 'strike' && e.time > 2)
  const examples = [
    ['Longest retreat', longest.n, (longest.from + longest.end) / 2],
    ['Largest single-frame regression', worst.n, (worst.from + worst.end) / 2],
    [
      'First strike after 2 s',
      archive.roster.findIndex((p) => p.id === strike.player),
      strike.time * 20,
    ],
  ]
  const films = examples.map(([title, n, t]) => {
    const from = max(0, min(end - 60, Math.round(t) - 30))
    const samples = Array.from({ length: 180 }, (_, k) => {
      draw(from + k / 3, true)
      const mesh = cast.group.children[n],
        bones = mesh.skeleton.bones
      return [
        ...mesh.position.toArray(),
        mesh.rotation.y,
        ...bones[0].position.toArray(),
        ...bones.flatMap((b) => b.quaternion.toArray()),
        frame.ball.x,
        frame.ball.z + 0.11,
        frame.ball.y,
      ].map((x) => +x.toFixed(6))
    })
    return { title, player: archive.roster[n], from, samples }
  })
  writeFileSync(folder + mode + '-film.json', JSON.stringify(films))
  console.log(longest, worst, examples)
  process.exit(0)
}
for (let k = 0; k < end; k++) draw(k)
for (const e of archive.events) {
  if (!['touch', 'strike'].includes(e.kind) || e.time * 20 >= end) continue
  const n = archive.roster.findIndex((p) => p.id === e.player)
  draw(e.time * 20, true)
  const gap = () => min(...gaps(cast.group.children[n], frame.ball).map((x) => x.visible))
  const d = gap()
  add(e.kind, 'gapMm', d * 1000)
  add(e.kind, 'miss10mm', +(d > 0.01))
  draw(max(0, e.time * 20 - 1 / 6), true)
  const before = gap()
  draw(e.time * 20, true)
  assert(abs(gap() - d) < 1e-6)
  add(e.kind, 'closing', 120 * (before - d))
}
function stats(a) {
  a.sort((a, b) => a - b)
  return [
    a.length,
    ...[
      a.reduce((x, y) => x + y, 0) / a.length,
      ...[0.5, 0.95, 0.99, 1].map((x) => a[Math.ceil(x * a.length) - 1]),
    ].map((x) => +x.toFixed(5)),
  ]
}
for (const g of Object.values(groups)) for (const k in g) g[k] = stats(g[k])
const summary = {
  mode,
  seed,
  seconds,
  simMs,
  poseMs: stats(times),
  rss: process.resourceUsage().maxRSS,
  hash: digest.digest('hex'),
  groups,
}
writeFileSync(folder + mode + seed + '.json', JSON.stringify(summary, null, 2))
writeFileSync(folder + mode + seed + '.back', JSON.stringify(log))
console.log(
  mode,
  seed,
  simMs,
  groups.back?.targetCm,
  groups.forward?.targetCm,
  groups.impact?.targetCm,
  groups.back?.slip,
)
