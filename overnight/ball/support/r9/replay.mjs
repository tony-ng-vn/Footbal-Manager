// Compare the same physical input even when a change alters earlier events.
// Run in this checkout with only the solver and its tests changed.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { isDeepStrictEqual } from 'node:util'
import { controls } from './controls.mjs'
import { TICK_HZ } from '../../../src/types.ts'
import { DT } from '../../../src/physics/types.ts'
import { cos, sin } from '../../../src/small-match/angles.ts'
import { contactDistance } from '../../../src/small-match/model.ts'

const substeps = Math.round(1 / (DT * TICK_HZ))
const base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const pinned = path => execFileSync('git', ['show', base + ':src/small-match/' + path], { encoding: 'utf8' })
const baseline = pinned('rules/contact.ts')
const ankleURL = import.meta.resolve('../../../src/small-match/ankle.ts')
const matchURL = import.meta.resolve('../../../src/eleven/match.ts')
const engineURL = import.meta.resolve('../../../src/small-match/engine.ts')
const solverURL = import.meta.resolve('../../../src/small-match/rules/contact.ts')
const proposal = readFileSync(process.env.BALL_SOLVER || new URL(solverURL), 'utf8')
const cases = [[83167, 221, 5, 'away-8'], [2201, 213, 2, 'home-10']]
const digest = x => hash('sha256', JSON.stringify(x))

// Private Node probes observe the unmodified motor outputs and the committed
// response before recoil. No global simulation changes or saved engine edits.
let cursor, captured, hits
export function input(tick, substep, ...args) {
  const { target } = cursor
  Object.assign(cursor, { tick, substep })
  if (target && target[1] === tick && target[2] === substep) captured = structuredClone(args)
}
export function impact(fraction, incident, impulses, start, end, players) {
  if (!hits) return
  for (const { index: i, strike, normal: n, foot } of impulses) {
    const dx = end[i].x - start[i].x, dy = end[i].y - start[i].y
    const x = incident.position.x - start[i].x - fraction * dx
    const y = incident.position.y - start[i].y - fraction * dy
    const travel = (dx * n.x + dy * n.y) / DT
    const response = foot.x * n.x + foot.y * n.y
    const prior = hits.findLast(h => h.tick === cursor.tick && h.substep === cursor.substep && h.player === players[i].id)
    hits.push({ tick: cursor.tick, substep: cursor.substep, player: players[i].id, fraction, strike, prior: prior?.fraction,
      gap: Math.hypot(x, y) - contactDistance, travel, response, mismatch: response - travel })
  }
}
function replace(text, key, value) {
  assert.equal(text.split(key).length, 2, 'Recheck instrumentation at ' + key)
  return text.replace(key, value)
}
const hook = registerHooks({
  load(url, context, next) {
    const [path, version] = url.split('?')
    if (!['original', 'candidate'].includes(version)) return next(url, context)
    let source
    const tap = 'import * as probe from ' + JSON.stringify(import.meta.url) + '\n'
    if (path === ankleURL) {
      source = pinned('ankle.ts')
    } else if (path === matchURL) {
      source = replace(readFileSync(new URL(path), 'utf8'), '/engine.ts\'', '/engine.ts?' + version + '\'')
    } else if (path === engineURL) {
      source = replace(readFileSync(new URL(path), 'utf8'), '/contact.ts\'', '/contact.ts?' + version + '\'')
      source = tap + replace(source, 'const result = stepBall(',
        'probe.input(tick,s,ball,players,intents,{start:before,end:boots,spent,ankles},last?.team ?? restart.team,restart,pitch,home); const result = stepBall(')
    } else if (path === solverURL) {
      const commit = '    ball = resolved.ball\n    roundImpact(ball)'
      source = tap + replace(version === 'original' ? baseline : proposal, commit,
        commit + '\n    probe.impact(elapsed,incident,resolved.impulses,start,end,players)')
    } else return next(url, context)
    if (version === 'original' && (path === solverURL || path === engineURL)) {
      source = replace(source, "/ankle.ts'", "/ankle.ts?original'")
    }
    return { shortCircuit: true, format: 'module-typescript', source }
  }
})
const variants = {}
function solve(stepBall, args, i, zero) {
  const copy = structuredClone(args)
  if (zero) copy[3].end[i].swing = 0
  const { contacts, ball } = stepBall(...copy)
  return { events: contacts.map(c => [c.index, c.kind, c.fraction]), velocity: ball.velocity, spent: copy[3].spent.has(i) }
}
function frozen(target, args) {
  const [seed, tick, substep, player] = target
  const [ball, players, intents, feet] = args
  const i = players.findIndex(p => p.id === player)
  const original = solve(variants.original.stepBall, args, i, false)
  const off = structuredClone(args)
  off[3].end[i].swing = 0
  const { incident, fraction } = variants.original.stepBall(...off).contacts[0]
  const p = players[i], a = feet.start[i], b = feet.end[i]
  const dx = b.x - a.x, dy = b.y - a.y
  const x = incident.position.x - a.x - fraction * dx, y = incident.position.y - a.y - fraction * dy
  const along = (u, v) => (u * x + v * y) / Math.hypot(x, y)
  const candidate = solve(variants.candidate.stepBall, args, i, false)
  const passive = solve(variants.candidate.stepBall, args, i, true)
  return { seed, tick, substep, player, action: intents[i].action, request: intents[i].swing, achieved: b.swing,
    normalAtOriginalPassive: { travel: along(dx / DT, dy / DT), ball: along(incident.velocity.x, incident.velocity.y),
      powered: b.swing * along(cos(p.facing), sin(p.facing)), gap: Math.hypot(x,y) - contactDistance },
    passiveFraction: fraction, initial: ball.velocity, original, candidate, passive,
    agrees: isDeepStrictEqual(candidate, passive) }
}
function run(variant, fixture, seconds, target) {
  cursor = { target }
  captured = undefined
  hits = []
  const samples = [...variant.match(fixture, { seconds })]
  const events = samples.flatMap(s => s.events)
  assert.equal(hits.length, events.filter(e => ['strike', 'touch'].includes(e.kind)).length)
  const strikes = hits.filter(h => h.strike)
  const fresh = hits.filter(h => h.prior === undefined)
  const bursts = hits.map((h, i) => {
    const start = h.tick * substeps + h.substep + h.fraction
    const group = hits.slice(i).filter(k => k.tick * substeps + k.substep + k.fraction < start + .1 / DT)
    return { count: group.length, at: start * DT, players: [...new Set(group.map(g => g.player))] }
  })
  const stats = { events: events.length, contacts: hits.length, strikes: strikes.length,
    mostIn100ms: bursts.sort((a,b) => b.count - a.count)[0],
    gapOver1um: hits.filter(h => h.gap > 1e-6).length,
    freshGapOver1um: fresh.filter(h => h.gap > 1e-6).length,
    maxFreshGapM: Math.max(0, ...fresh.map(h => h.gap)),
    duplicate: hits.filter(h => h.prior === h.fraction).length,
    maxGapM: Math.max(0, ...hits.map(h => h.gap)),
    slowerThanTravel: hits.filter(h => h.mismatch < -1e-6).length,
    fasterThanTravel: hits.filter(h => h.mismatch > 1e-6).length,
    maxNormalDifference: Math.max(0, ...hits.map(h => Math.abs(h.mismatch))),
    eventHash: digest(events), sampleHash: digest(samples) }
  hits = undefined
  return { events, stats, captured }
}
function compare(seed, seconds, changed) {
  const target = cases.find(row => row[0] === seed)
  const fixture = variants.original.reference(seed)
  if (changed) {
    fixture.homeDirection = -1
    if (seed % 2) fixture.teams.reverse()
  }
  const before = run(variants.original, structuredClone(fixture), seconds, target)
  const after = run(variants.candidate, structuredClone(fixture), seconds, target)
  let common = 0
  while (common < before.events.length && isDeepStrictEqual(before.events[common], after.events[common])) common++
  return { seed, seconds, changed, original: before.stats, candidate: after.stats, common,
    firstChange: [before.events[common], after.events[common]],
    firstActions: target && after.events.filter(e => ['strike', 'control'].includes(e.kind)).map(e =>
      [e.time, e.player, e.kind, e.action]),
    near: target && after.events.filter(e => e.player === target[3] && Math.abs(e.time - target[1] / TICK_HZ) < .15),
    fixed: target && frozen(target, before.captured), sameInput: target && isDeepStrictEqual(before.captured, after.captured) }
}
// Let this module finish loading before the instrumented imports read its taps.
async function main() {
  try {
    for (const version of ['original', 'candidate']) {
      variants[version] = {
        ...await import(matchURL + '?' + version),
        ...await import(solverURL + '?' + version),
      }
    }
  } finally {
    hook.deregister()
  }

  const mode = process.argv[2] ?? 'anchors'
  assert(['anchors', 'dev', 'holdout'].includes(mode))
  const first = mode === 'holdout' ? 9855500 : 9855000
  const seeds = mode === 'anchors' ? cases.map(c => c[0]) : Array.from({length:4}, (_,i) => first+i)
  const rows = seeds.map(seed => compare(seed, mode === 'anchors' ? 12 : 16, mode !== 'anchors'))
  const probes = mode === 'anchors' ? undefined : controls(first, variants.original.stepBall, variants.candidate.stepBall)
  const ankle = hash('sha256', readFileSync(new URL(ankleURL)))
  console.log(JSON.stringify({ base, mode, solver: hash('sha256', proposal), ankle, rows, probes }, null, 2))
}
main().catch(error => { console.error(error); process.exitCode = 1 })
