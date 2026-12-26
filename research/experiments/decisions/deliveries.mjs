// Distinguish a requested pass, the next actual strike, and later control.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execution, hz, load, windowEvents } from './audit.mjs'
import { measure } from './consequences.mjs'

export function delivery(row, branch, tick, seconds) {
  const request = { ...row, branch, tick }
  const remaining = (row.tick + seconds * hz - tick) / hz
  const aim = execution(request, remaining)
  if (!['originalAim', 'reselectedAim'].includes(aim)) return { aim }
  const events = windowEvents(request, remaining)
  const index = events.findIndex(e => e.kind === 'strike')
  const kick = events[index]
  const result = { aim, speed: kick.speed, released: kick.time - row.tick / hz }
  const flight = events.slice(index + 1)
  const next = flight.find(e => e.kind !== 'touch')
  const target = branch.plan.kick.route.id
  const through = flight.filter(e => !next || e.time <= next.time)
  const deflected = through.some(e => e.kind === 'touch' && e.player !== target)
  const tied = next && through.some(e => e !== next && e.time === next.time &&
    (e.player !== next.player || !['control', 'touch', 'strike'].includes(e.kind)))
  const outcome = tied ? 'review' : deflected ? 'deflected' : !next ? 'pending'
    : !['control', 'strike'].includes(next.kind) ? 'stoppage'
    : next.player === target ? 'clean' : next.team !== row.self.team ? 'opponent' : 'other'
  return { ...result, outcome, next: next?.player, kind: next?.kind }
}

function study(start, pair, seconds) {
  const carry = pair.find(r => r.branch.plan.kick.action === 'carry')
  const pass = pair.find(r => r.branch.plan.kick.action === 'pass')
  const atFour = measure(carry, 4)
  const repeated = atFour.carryStrikes >= 2
  const natural = measure(carry, seconds)
  const routes = start.routes.map(({ target, tick, forward, selected, initialStatus, now, later }) => {
    assert.equal(later.branch.plan.kick.route.id, target)
    assert.equal(later.branch.plan.kick.action, 'pass')
    if (now) {
      assert.equal(now.plan.kick.route.id, target)
      assert.deepEqual(now.plan.kick, carry.d.candidates[now.index].kick)
    }
    assert.deepEqual(later.events.slice(later.events.length - later.branch.events.length), later.branch.events)
    if (selected) assert.deepEqual(later.events, carry.branch.events)
    return {
      target, tick, forward, selected, initialStatus,
      immediate: now && delivery(carry, now, carry.tick, seconds),
      delayed: delivery(carry, later.branch, tick, seconds),
      immediateTeam: now && measure({ ...carry, branch: now }, seconds),
      delayedTeam: measure({ ...carry, branch: { ...carry.branch, events: later.events } }, seconds)
    }
  })
  return {
    opening: carry.opening, id: start.id, rankings: start.rankings, repeated,
    noGain: repeated && atFour.lastTeam.metres <= 0, natural, originalPass: measure(pass, seconds), routes
  }
}

function summarize(starts, include = () => true) {
  const routes = starts.flatMap(s => s.routes.filter(include).map(r => ({ ...r, natural: s.natural })))
  const eligible = starts.filter(s => s.routes.some(include))
  const paired = routes.filter(r => r.immediate)
  const kicked = p => !!p.outcome
  const clean = p => p.outcome === 'clean'
  const count = predicate => paired.filter(predicate).length
  const arm = field => ({
    struck: count(r => kicked(r[field])), clean: count(r => clean(r[field])),
    teammate: count(r => r[field + 'Team'].teammate),
    opponent: count(r => r[field + 'Team'].opponent),
    gainedTeammate: count(r => !r.natural.teammate && r[field + 'Team'].teammate),
    lostTeammate: count(r => r.natural.teammate && !r[field + 'Team'].teammate)
  })
  return {
    starts: starts.length, ranked: starts.filter(s => s.rankings).length,
    eligible: eligible.length, naturalTeammate: eligible.filter(s => s.natural.teammate).length,
    naturalOpponent: eligible.filter(s => s.natural.opponent).length,
    routes: routes.length, paired: paired.length, immediate: arm('immediate'), delayed: arm('delayed'),
    afterCarry: Object.fromEntries(Object.entries(Object.groupBy(routes, r =>
      r.delayed.outcome ?? r.delayed.aim)).map(([key, group]) => [key, group.length])),
    both: count(r => clean(r.immediate) && clean(r.delayed)),
    immediateOnly: count(r => clean(r.immediate) && !clean(r.delayed)),
    delayedOnly: count(r => !clean(r.immediate) && clean(r.delayed)),
    neither: count(r => !clean(r.immediate) && !clean(r.delayed))
  }
}

if (import.meta.main) {
  const [source, dir] = process.argv.slice(2)
  const { primary } = load(source)
  const report = {}
  for (const seconds of [4, 6]) {
    const starts = []
    for (const [opening, group] of Object.entries(Object.groupBy(primary, r => r.opening))) {
      const saved = JSON.parse(readFileSync(join(dir, opening + '.json')))
      assert.deepEqual(saved.map(r => r.id), [...new Set(group.map(r => r.id))])
      for (const start of saved) starts.push(study(start, group.filter(r => r.id === start.id), seconds))
    }
    report[seconds] = {
      starts, all: summarize(starts), unused: summarize(starts, r => !r.selected),
      unusedForward: summarize(starts, r => r.forward && !r.selected),
      chosenForward: summarize(starts, r => r.forward && r.selected),
      noGain: summarize(starts.filter(s => s.noGain))
    }
  }
  console.log(JSON.stringify(report, null, 2))
}
