import { execFileSync } from 'node:child_process'
import { motor } from '../../src/small-match/movement.ts'
import { stepBall } from '../../src/small-match/rules/contact.ts'
import { roll } from '../../src/small-match/perception/sight.ts'
import { registerHooks } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { PerspectiveCamera, Vector3 } from 'three'
import { jointNames, prefix } from '../../src/body/rig.ts'
import { timeline } from '../../src/match-view/timeline.ts'
import { matchPlayers, skyAndRed } from '../../src/body/match.ts'
import assert from 'node:assert/strict'
const { cos, sin, hypot, PI } = Math
const dir = 'artifacts/foundation/'
let mode = 0,
  legs,
  changes = 0
// Freeze only a candidate request, then re-evaluate on the next observation.
function choose(p, b, d, leg) {
  if (!leg || !b || b.age || hypot(b.x - p.x, b.y - p.y) > 3.2) return d
  const c = cos(d.facing),
    s = sin(d.facing)
  function predict(target) {
    const q = { ...p },
      move = motor(new Map([[p.id, { ...leg }]]), true)
    let before = [{ ...leg, x: p.x + 0.4 * cos(p.facing), y: p.y + 0.4 * sin(p.facing) }]
    let ball = {
      position: { x: b.x, y: b.y, z: 0 },
      velocity: { x: b.vx, y: b.vy, z: 0 },
      spin: { x: -b.vy / 0.11, y: b.vx / 0.11, z: 0 },
    }
    const spent = new Set(),
      cmd = { ...d, target }
    let at, exit
    for (let k = 0; k < 78; k++) {
      const after = move([q], [cmd])
      const result = stepBall(ball, [q], [cmd], { start: before, end: after, spent }, p.team)
      ball = result.ball
      before = after
      if (!at && result.contacts.length) {
        at = k + 1
        exit = hypot(ball.velocity.x - 1.4 * d.swing * c, ball.velocity.y - 1.4 * d.swing * s)
      }
      if (at && k + 1 >= at + 12) {
        const gap = hypot(ball.position.x - q.x, ball.position.y - q.y)
        return {
          at,
          cost:
            exit + at / 120 + (d.swing > 4 ? Math.max(0, 0.7 - gap) * 3 : Math.max(0, gap - 0.85) * 3),
        }
      }
    }
    return { cost: Infinity }
  }
  let best = predict(d.target),
    choice = d
  for (const t of [0.15, 0.35, 0.55]) {
    const m = roll(b, t),
      target = { x: m.x - 0.4 * c, y: m.y - 0.4 * s },
      r = predict(target)
    if (r.cost + 0.35 < best.cost) {
      best = r
      choice = { ...d, target }
    }
  }
  if (choice !== d) changes++
  return choice
}
globalThis.foundationMotor = () => motor((legs = new Map()), mode > 0)
globalThis.foundationProbe = (v, d) =>
  mode === 2 && !v.restart && !v.recovering && d.swing && d.aim
    ? choose(v.self, v.ball, d, legs.get(v.self.id))
    : d
const hook = registerHooks({
  load(url, ctx, next) {
    const brain = url.endsWith('/src/small-match/player.ts')
    if (!brain && !url.endsWith('/src/small-match/engine.ts')) return next(url, ctx)
    const key = brain
      ? 'options.record?.(belief, copyIntent(intent))\n      return intent'
      : 'const move = motor()'
    const source = readFileSync(new URL(url), 'utf8')
    assert.equal(source.split(key).length, 2)
    return {
      format: 'module-typescript',
      shortCircuit: true,
      source: source.replace(
        key,
        brain
          ? 'const revised=globalThis.foundationProbe(belief,intent);options.record?.(belief,copyIntent(revised));return revised'
          : 'const move = globalThis.foundationMotor()',
      ),
    }
  },
})
const { match, reference } = await import('../../src/eleven/match.ts')
const { play } = await import('../../src/small-match/index.ts')
hook.deregister()
globalThis.fetch = async (url) => new Response(readFileSync('public' + url))
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) }
const cast = await matchPlayers(skyAndRed),
  camera = new PerspectiveCamera()
// Load the production actor separately so the mesh comparison excludes
// even the previous backward-gait experiment.
const stockHook = registerHooks({
  resolve(spec, ctx, next) {
    const r = next(spec, ctx)
    if (ctx.parentURL?.endsWith('?stock') && r.url.includes('/src/body/') && r.url.endsWith('.ts'))
      return { ...r, url: r.url + '?stock' }
    return r
  },
  load(url, ctx, next) {
    if (!url.endsWith('?stock')) return next(url, ctx)
    const path = 'src/body/' + new URL(url).pathname.split('/').pop()
    return {
      shortCircuit: true,
      format: 'module-typescript',
      source: execFileSync('git', ['show', 'f56db29e:' + path], { encoding: 'utf8' }),
    }
  },
})
const stock = await (await import('../../src/body/match.ts?stock')).matchPlayers(skyAndRed)
stockHook.deregister()
function render(frames, events, id, from = 0, actor = cast) {
  const reel = timeline({ frames, events, seed: 0 })
  actor.prepare(frames, false, { events, radius: 0.11 })
  const j = frames[0].players.findIndex((p) => p.id === id),
    mesh = actor.group.children[j]
  const bones = jointNames.map((n) => mesh.skeleton.getBoneByName(prefix + n))
  return Array.from({ length: 150 }, (_, i) => {
    const f = reel.pose(from + (i * 2) / 3)
    actor.update(f, camera, 800, true)
    const b = f.boots[j],
      p = f.players[j]
    return {
      q: bones.map((bone, index) =>
        (index ? bone.quaternion : bone.getWorldQuaternion(bone.quaternion.clone())).toArray(),
      ),
      points: bones.map((b) => new Vector3().setFromMatrixPosition(b.matrixWorld).toArray()),
      ball: [f.ball.x, f.ball.z + 0.11, f.ball.y],
      plant: b.plant,
      load: b.load,
      facing: p.facing,
      speed: p.speed,
    }
  })
}
function drill(which, on) {
  const p = { id: 'a', number: 8, team: 0, keeper: false, x: 0, y: 0, facing: 0, vx: 0, vy: 0, speed: 0 }
  const map = new Map(),
    move = motor(map, on),
    frames = [],
    events = [],
    spent = new Set()
  let before = [{ x: 0.4, y: 0, swing: 0, plant: -1, phase: 0 }],
    ball = {
      position: { x: which === 0 ? -12 : which === 1 ? 5 : 10.6, y: 0, z: 0 },
      velocity: { x: which === 1 ? -2.5 : which === 2 ? -4.6 : 0, y: 0, z: 0 },
      spin: { x: 0, y: (which === 2 ? -4.6 : which === 1 ? -2.5 : 0) / 0.11, z: 0 },
    },
    d
  for (let i = 0; i <= 600; i++) {
    const t = i / 120,
      b = ball.position
    if (i % 6 === 0) {
      frames.push({ tick: i / 6, players: [{ ...p }], boots: before, ball: { ...b } })
      let angle = 0,
        x = 0,
        y = 0,
        swing = 0
      if (!which) {
        if (t > 0.3) {
          x = 4
          if (t > 2.3) {
            angle = PI * 0.55
            x = 3
            y = 6
          }
        }
      } else if (which === 2) {
        if (t > 1.45 && !events.length) {
          x = b.x - 0.38
          swing = 10
        }
        if (events.length) x = events[0].position.x + 0.5
      } else {
        angle = events.length ? Math.min(1.15, (t - events[0].time) * 2) : 0
        x = b.x - 0.4 * cos(angle)
        y = b.y - 0.4 * sin(angle)
        if (events.length && hypot(b.x - p.x, b.y - p.y) < 0.95) swing = 2
      }
      d = {
        target: { x, y },
        swing,
        action: which === 2 ? 'shoot' : which === 1 ? (events.length ? 'carry' : 'receive') : 'support',
        facing: angle,
        reason: 'controlled',
      }
      if (on && which && (which === 1 || t > 1.45) && !events.length)
        d = choose(p, { ...b, vx: ball.velocity.x, vy: ball.velocity.y }, d, map.get(p.id))
    }
    const end = move([p], [d]),
      r = stepBall(ball, [p], [d], { start: before, end, spent }, 0)
    ball = r.ball
    before = end
    for (const e of r.contacts)
      events.push({
        time: (i + e.fraction) / 120,
        player: p.id,
        team: 0,
        kind: e.kind,
        position: e.position,
        speed: e.speed,
        action: d.action,
      })
  }
  console.log(which, on, events.length, events.slice(0, 2), p.x, p.y)
  return { frames, events }
}
const duels = []
for (const [which, title] of [
  'Brake and redirect',
  'Receive and carry',
  'Approach and strike',
].entries()) {
  const row = { title, hz: 30, names: jointNames, human: which === 2 }
  for (const on of [false, true]) {
    const { frames, events } = drill(which, on)
    row[on ? 'trial' : 'base'] = render(frames, events, 'a')
    if (!on) row.production = render(frames, events, 'a', 0, stock)
    row[on ? 'impact' : 'originalImpact'] = events[0]?.time
  }
  duels.push(row)
}
writeFileSync(dir + 'mesh.json', JSON.stringify(duels))
if (process.argv.includes('--mesh-only')) {
  process.exit(0)
}
const row = { title: 'Autonomous 11v11 - home 9', hz: 30, names: jointNames }
for (mode of [0, 2]) {
  const records = [...match(reference(42), { seconds: 12 })]
  const frames = records.map((x) => x.frame),
    events = records.flatMap((x) => x.events)
  row[mode ? 'trial' : 'base'] = render(frames, events, 'home-9', 138)
}
duels.push(row)
writeFileSync(dir + 'duels.json', JSON.stringify(duels))
const { record, Archive } = await import('../../src/eleven/recording.ts')
for (mode of [0, 2]) {
  const packet = record(reference(42), 400).next().value
  const archive = new Archive()
  archive.append(packet)
  assert.equal(!!archive.frame(180).boots[0].load, !!mode)
  writeFileSync(
    dir + 'packet' + mode + '.json',
    JSON.stringify(packet, (_, v) =>
      ArrayBuffer.isView(v)
        ? {
            type: v.constructor.name,
            bytes: Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64'),
          }
        : v,
    ),
  )
}
function evaluate(seed, n) {
  changes = 0
  const begin = performance.now()
  const { frames, events } =
    n === 6
      ? play(seed, 30)
      : ((a) => ({ frames: a.map((x) => x.frame), events: a.flatMap((x) => x.events) }))([
          ...match(reference(seed), { seconds: 30 }),
        ])
  const ms = Math.round(performance.now() - begin)
  const air = Array(n).fill(0)
  let longest = 0
  let flips = 0,
    far = 0,
    total = 0,
    top = 0,
    plant = 0
  for (let k = 2; k < frames.length; k++)
    for (const [i, p] of frames[k].players.entries()) {
      const v = 20 * (p.facing - frames[k - 1].players[i].facing),
        u = 20 * (frames[k - 1].players[i].facing - frames[k - 2].players[i].facing)
      if (v * u < -16) flips++
      const b = frames[k].boots[i]
      if (b.load?.side) {
        total++
        const dist = hypot(b.load.x - p.x, b.load.y - p.y)
        if (dist > 0.6) far++
        top = Math.max(top, dist)
      }
      if (b.plant) plant++
      air[i] = b.plant ? 0 : air[i] + 1
      longest = Math.max(longest, air[i])
    }
  const contacts = events.filter((e) => ['touch', 'strike'].includes(e.kind))
  return {
    mode,
    seed,
    n,
    ms,
    longest,
    flips,
    far,
    total,
    top,
    plant,
    changes,
    touches: contacts.length,
    strikes: contacts.filter((e) => e.kind === 'strike').length,
    goals: events.filter((e) => e.kind === 'goal').length,
    repeats: contacts.filter(
      (e, k) => k && e.player === contacts[k - 1].player && e.time - contacts[k - 1].time < 0.1,
    ).length,
    events,
  }
}
const summary = []
for (const seed of [42, 83167, 771231, 166753, 314159, 965827, 647209, 809012])
  for (const n of [6, 22])
    for (mode of [0, 1, 2]) {
      const { events, ...r } = evaluate(seed, n)
      if (seed === 809012) assert.deepEqual(events, evaluate(seed, n).events)
      summary.push(r)
    }
writeFileSync(dir + 'ground-results.json', JSON.stringify(summary))
console.table(summary)
