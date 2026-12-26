// Compare the actual unmodified continuation with repeated requests for
// the still-offered receiver. All outcomes use the original carry clock.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hz, load } from './audit.mjs'
import { measure } from './consequences.mjs'
import { delivery } from './deliveries.mjs'

export function trigger(reset) {
  if (!reset) return 'no active check'
  if (reset.pressure) return 'closeDown override'
  if (reset.expired) return reset.error > .7 ? 'expiry and deviation' : 'expiry'
  if (reset.error > .7) return 'deviation'
  if (reset.offside) return 'offside'
  if (reset.risk === undefined) return 'missing route'
  assert(reset.priorRisk < .5 && reset.risk >= .5)
  return 'risk'
}

export function assess(carry, tick, seconds, { branch, events }) {
  const play = measure({ ...carry, branch: { ...carry.branch, events } }, seconds)
  const pass = delivery(carry, branch, tick, seconds)
  return { pass, clean: pass.outcome === 'clean', teammate: play.teammate, opponent: play.opponent,
    last: play.lastTeam, stop: play.stop, review: play.review }
}

function inspect(carry, route, recorded, seconds) {
  const { id, tick, target, selected, forward, risk, rankings, retried, retained } = recorded
  const cutoff = carry.tick + seconds * hz
  const change = rankings.find(r => r.at < cutoff && r.winner !== target)
  const atFour = measure(carry, 4)
  return {
    opening: carry.opening, id, tick, target, selected, forward, risk,
    initialDeadline: (route.later.branch.plan.end - tick) / hz, forecast: recorded.delay,
    noGain: atFour.carryStrikes >= 2 && atFour.lastTeam.metres <= 0,
    change, trigger: change && trigger(change.reset),
    elapsed: change && (change.at - tick) / hz,
    retries: retried.filter(r => r.at < cutoff && r.winner !== target &&
      r.prior === target && r.risk !== undefined).length,
    ordinary: assess(carry, tick, seconds, route.later), held: change && retained && assess(carry, tick, seconds, retained)
  }
}

const counts = (rows, key) => Object.fromEntries(Object.entries(Object.groupBy(rows, key))
  .map(([value, group]) => [value, group.length]))

function summary(rows) {
  const changed = rows.filter(r => r.change)
  const paired = changed.filter(r => r.held)
  const tally = key => ({
    both: paired.filter(r => r.ordinary[key] && r.held[key]).length,
    gained: paired.filter(r => !r.ordinary[key] && r.held[key]).length,
    lost: paired.filter(r => r.ordinary[key] && !r.held[key]).length
  })
  const comparable = changed.filter(r => r.change.comparison?.both !== undefined)
  const screen = field => comparable.filter(r => r.change.comparison[field] < .5).length
  const races = changed.filter(r => r.trigger === 'risk' && r.change.race)
  for (const r of races) assert.equal(r.change.race.initial, r.risk)
  const crosses = field => races.filter(r => typeof r.change.race[field] === 'number' &&
    r.change.race[field] >= .5).length
  return {
    requests: rows.length, changed: changed.length, retained: paired.length,
    triggers: counts(changed, r => r.trigger), availability: counts(changed, r => r.change.status),
    heldOutcomes: counts(paired, r => r.held.pass.outcome ?? r.held.pass.aim),
    clean: tally('clean'), teammate: tally('teammate'), opponent: tally('opponent'),
    fixedFlight: { comparable: races.length, receiver: crosses('receiver'),
      rivals: crosses('rivals'), both: crosses('both') },
    sameAim: { comparable: comparable.length, current: screen('actual'),
      predictedBody: screen('body'), predictedBall: screen('ball'), predictedBoth: screen('both') }
  }
}

if (import.meta.main) {
  const [source, timings, switches] = process.argv.slice(2)
  const { primary } = load(source)
  const report = {}
  for (const seconds of [4, 6]) {
    const rows = []
    for (const [opening, group] of Object.entries(Object.groupBy(primary, r => r.opening))) {
      const read = dir => JSON.parse(readFileSync(join(dir, opening + '.json')))
      const cases = read(switches)
      const routes = read(timings).flatMap(s => s.routes.map(r => ({ ...r, id: s.id })))
      const key = r => [r.id, r.tick, r.target, r.selected, r.forward]
      assert.deepEqual(cases.map(key), routes.map(key))
      for (const [i, record] of cases.entries()) {
        const carry = group.find(r => r.id === record.id && r.branch.plan.kick.action === 'carry')
        rows.push(inspect(carry, routes[i], record, seconds))
      }
    }
    report[seconds] = {
      all: summary(rows), natural: summary(rows.filter(r => r.selected)),
      unusedForward: summary(rows.filter(r => !r.selected && r.forward)),
      risk: summary(rows.filter(r => r.trigger === 'risk')),
      expiry: summary(rows.filter(r => r.trigger === 'expiry')),
      stalled: summary(rows.filter(r => r.noGain)), rows
    }
  }
  console.log(JSON.stringify(report, null, 2))
}
