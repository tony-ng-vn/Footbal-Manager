// World snapshots are for offline attribution only. Never pass them to a player.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { load, hz } from './audit.mjs'
import { assess } from './retention.mjs'
import { loadEngine } from './engine.mjs'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const byId = (players, id) => players.find(p => p.id === id)
const physical = players => players.map(p => ({ ...p, age: 0 }))

// Risk is the maximum over opponents. Keep all tied leaders.
export function threats(passPath, start, opponents, remaining) {
  const { launch, delay } = start.forecast
  const score = rivals => passPath(launch, start.receiver, rivals, start.field, remaining, delay).risk
  const risk = score(opponents)
  const individual = opponents.map(p => ({ id: p.id, risk: score([p]) }))
  assert.equal(risk, Math.max(0, ...individual.map(p => p.risk)))
  return { risk, leaders: individual.filter(p => p.risk === risk && risk > 0).map(p => p.id), individual }
}

function isolate({ passPath, atRelease }, row) {
  const { tick, change, checks, world } = row
  const start = checks.find(c => c.at === tick && !c.recheck)
  const end = checks.find(c => c.at === change.at && c.recheck)
  assert.equal(world.length, change.at - tick + 1)
  const elapsed = (end.at - tick) / hz
  const remaining = start.forecast.delay - elapsed
  assert(remaining >= 0)
  const before = threats(passPath, start, start.rivals, start.forecast.delay)
  const after = threats(passPath, start, end.rivals, remaining)
  assert.equal(before.risk, change.race.initial)
  assert.equal(after.risk, change.race.rivals)
  const actualStart = physical(world[0]), actualEnd = physical(world.at(-1))
  const truthBefore = threats(passPath, start, actualStart, start.forecast.delay)
  const truthAfter = threats(passPath, start, actualEnd, remaining)
  // Decompose the change in the top private threat. When there are ties
  // retain each rival separately. Only use matched identities for swaps.
  const leaders = after.leaders.map(id => {
    const p = byId(start.rivals, id), q = byId(end.rivals, id)
    const a = byId(actualStart, id), b = byId(actualEnd, id)
    const score = player => threats(passPath, start, [player], remaining).risk
    const facts = {
      id, age: q.age, moved: distance(a, b), positionError: distance(q, b),
      actualBefore: byId(truthBefore.individual, id).risk,
      actualAfter: byId(truthAfter.individual, id).risk
    }
    if (!p) return { ...facts, newOpponent: true }
    const expected = atRelease(p, elapsed)
    const priorAge = p.age + elapsed
    // Replacing the age also changes the remaining extrapolation budget.
    return {
      ...facts, priorAge: p.age, refreshed: Math.round(q.age * hz) < Math.round(priorAge * hz),
      predictedError: distance(expected, b), velocityChange: Math.hypot(q.vx - p.vx, q.vy - p.vy),
      oldVelocity: score({ ...q, vx: p.vx, vy: p.vy }),
      oldPosition: score({ ...q, x: expected.x, y: expected.y }),
      oldAge: score({ ...q, age: priorAge }),
      noUpdate: score({ ...expected, age: priorAge }),
      projectedShift: distance(atRelease(p, start.forecast.delay), atRelease(q, remaining))
    }
  })
  const scores = checks.filter(c => c.at > tick || !c.recheck).map(c => {
    const f = c.forecast
    return { tick: c.at, risk: f.status === 'known'
      ? passPath(f.launch, c.receiver, c.rivals, c.field, f.delay)?.risk : undefined,
      status: f.reason ?? f.status }
  })
  const last = scores.at(-1)
  assert.equal(last.tick, change.at)
  if (last.status === 'known') assert.equal(last.risk, change.reset.risk)
  return { before, after, truthBefore, truthAfter, leaders, scores }
}

export function compare(carry, row, later, seconds) {
  const { tick, target, skipped, change } = row
  const first = skipped.branch.reranks.find(r => r.tick > change.at &&
    r.tick < carry.tick + hz * seconds && r.kick.route?.id !== target)
  const intervened = skipped.branch.events.some(e => first && (e.decisionTick !== undefined
    ? e.decisionTick < first.tick : e.time <= first.tick / hz) &&
    (e.player !== carry.self.id || !['control', 'touch'].includes(e.kind)))
  return {
    ordinary: assess(carry, tick, seconds, later),
    skipped: assess(carry, tick, seconds, skipped),
    ticksUntilSwitch: first && !intervened ? first.tick - change.at : undefined
  }
}

if (import.meta.main) {
  const [source, timings, dir] = process.argv.slice(2)
  const { primary } = load(source)
  const engine = await loadEngine()
  const rows = []
  for (const [opening, group] of Object.entries(Object.groupBy(primary, r => r.opening))) {
    const read = folder => JSON.parse(readFileSync(join(folder, opening + '.json')))
    const originals = read(timings).flatMap(s => s.routes.map(r => ({ ...r, id: s.id })))
    const cases = read(dir)
    const key = r => [r.id, r.tick, r.target, r.selected, r.forward]
    assert.deepEqual(cases.map(key), originals.map(key))
    for (const [i, r] of cases.entries()) {
      if (!r.skipped) continue
      const carry = group.find(c => c.id === r.id && c.branch.plan.kick.action === 'carry')
      const window = seconds => compare(carry, r, originals[i].later, seconds)
      const { id, tick, target, selected, forward, change } = r
      rows.push({ opening, id, tick, target, selected, forward, change,
        ...isolate(engine, r), 4: window(4), 6: window(6) })
    }
  }
  assert.equal(rows.length, 22)
  console.log(JSON.stringify(rows, null, 2))
}
