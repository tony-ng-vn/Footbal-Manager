// Evaluation only. Later menus and observed events never enter the initial decision.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hz, load, windowEvents } from './audit.mjs'
import { measure } from './consequences.mjs'

const actor = view => view.d.belief.self.id
const tick = view => view.d.belief.tick
const motion = ball => !ball.age && !ball.motionUnknown
const play = e => e.kind === 'control' || e.kind === 'strike'
// A zero-fraction touch follows its command even if they have equal times.
const seen = (event, view) => event.decisionTick === undefined
  ? event.time <= tick(view) / hz : event.decisionTick < tick(view)

export function follow(row, views, seconds) {
  const events = windowEvents(row, seconds)
  const end = events.findIndex(e => !(play(e) || e.kind === 'touch') ||
    (play(e) && e.team !== row.self.team))
  const live = end < 0 ? events : events.slice(0, end)
  const teammate = live.find(e => play(e) && e.player !== row.self.id)
  const first = live.find(e => e.kind === 'strike')
  const beforeEnd = views.filter(v => tick(v) < row.tick + hz * seconds &&
    (end < 0 || !seen(events[end], v)))
  const own = first?.player === row.self.id
    ? beforeEnd.filter(v => actor(v) === row.self.id && seen(first, v) &&
      (!teammate || !seen(teammate, v))) : []
  // The first new menu may arrive too late to explain the second impulse.
  const strikes = live.filter(e => e.kind === 'strike' && e.player === row.self.id)
  const beforeSecond = strikes[1] && own.filter(v => !seen(strikes[1], v)).length
  const secondBeforeMenu = beforeSecond === 0
  const repeat = secondBeforeMenu && strikes[0].aimTick !== undefined &&
    strikes[0].aimTick === strikes[1].aimTick
  const result = { own, beforeSecond, reusedBeforeMenu: !!repeat }
  if (!teammate) return result

  // Preactivation before receiving is not a post-contact choice. Anchor on
  // the first contact since the previous player's last control or strike.
  const id = teammate.player
  const toPlay = live.slice(0, live.indexOf(teammate) + 1)
  const start = toPlay.findLastIndex(e => play(e) && e.player !== id) + 1
  const contact = toPlay.slice(start).find(e => e.player === id)
  const handoff = live.slice(live.indexOf(teammate)).find(e =>
    e.kind === 'strike' || (play(e) && e.player !== id))
  const after = beforeEnd.filter(v => actor(v) === id && seen(contact, v) &&
    (!handoff || !seen(handoff, v)))
  const fresh = after.find(v => motion(v.d.belief.ball))
  return { ...result, receiver: after[0], fresh, recipient: id, firstTime: contact.kind === 'strike' }
}

const absent = (a, b) => a.filter(id => !b.includes(id))
export function describe({ d, pressure, routes }) {
  const { ball, others, self, tick } = d.belief
  const visible = others.filter(p => p.team === self.team && p.age === 0).map(p => p.id)
  const passes = d.candidates.filter(c => c.kick.action === 'pass')
  const known = passes.filter(c => c.status === 'known')
  const screened = known.filter(c => c.kick.route.risk < .5)
  const ids = xs => xs.map(c => c.kick.route.id)
  const choice = d.candidates[d.win].kick
  const byStatus = status => routes.filter(r => r.status === status).map(r => r.id)
  assert.deepEqual(byStatus('known'), ids(known))
  const outlets = ids(screened)
  const forward = routes.filter(r => r.meeting && outlets.includes(r.id) &&
    (r.meeting.x - ball.x) * d.direction > 0).map(r => r.id)
  return {
    player: self.id, tick, visible, pressure, speed: Math.hypot(self.vx, self.vy),
    fresh: motion(ball), justTouched: d.belief.justTouched, offered: ids(passes), known: ids(known),
    releaseSeconds: Object.fromEntries(routes.filter(r => r.status === 'known').map(r => [r.id, r.delay])),
    screened: outlets, forward, missingMotion: byStatus('observation'),
    beyondHorizon: byStatus('horizon'), infeasible: byStatus('infeasible'), out: byStatus('out'),
    choice: choice.action, target: choice.route?.id
  }
}

export function changes(a, b) {
  assert.equal(a.player, b.player)
  return {
    seconds: (b.tick - a.tick) / hz, freshBoth: a.fresh && b.fresh,
    pressureDelta: b.pressure - a.pressure,
    visibleAdded: absent(b.visible, a.visible), visibleLost: absent(a.visible, b.visible),
    offeredAdded: absent(b.offered, a.offered), offeredLost: absent(a.offered, b.offered),
    added: absent(b.screened, a.screened), lost: absent(a.screened, b.screened),
    retained: a.screened.filter(id => b.screened.includes(id))
  }
}

function inspect(row, views, seconds) {
  const initial = describe(views.find(v => tick(v) === row.tick && actor(v) === row.self.id))
  const { own, beforeSecond, reusedBeforeMenu, receiver, fresh, recipient, firstTime } = follow(row, views, seconds)
  const next = own[0] && describe(own[0])
  const previous = receiver && views.findLast(v => actor(v) === recipient && tick(v) < tick(receiver))
  const received = receiver && describe(receiver)
  const outcome = measure(row, seconds)
  return {
    opening: row.opening, id: row.id, request: row.branch.plan.kick.action, original: row.original,
    initial, next, delta: next && changes(initial, next), recipient, firstTime, received,
    freshReceiver: fresh && describe(fresh),
    receiverDelta: previous && changes(describe(previous), received),
    result: outcome.result, review: outcome.review, contested: outcome.contested,
    menusBeforeSecond: outcome.carryStrikes >= 2 ? beforeSecond : undefined,
    repeated: outcome.carryStrikes >= 2, reusedBeforeMenu: outcome.carryStrikes >= 2 && reusedBeforeMenu,
    metres: outcome.lastTeam?.metres,
    laterChoices: own.slice(1).map(describe)
  }
}

// Keep missing decisions in the population. Changes and the next choice
// are conditional on the same player getting another ranking.
function describeGroup(rows) {
  const decisions = rows.filter(r => r.next)
  const count = test => decisions.filter(test).length
  const fresh = decisions.filter(r => r.delta.freshBoth)
  const retained = decisions.flatMap(r => r.delta.retained.map(id => ({
    elapsed: r.delta.seconds,
    change: r.next.releaseSeconds[id] - r.initial.releaseSeconds[id]
  })))
  const reconsidered = decisions.filter(r => r.menusBeforeSecond > 0)
  return {
    branches: rows.length, actorReranked: decisions.length,
    repeatedBeforeMenu: rows.filter(r => r.reusedBeforeMenu).length,
    reconsideredBeforeSecond: reconsidered.length,
    forwardBeforeSecond: reconsidered.filter(r =>
      [r.next, ...r.laterChoices].slice(0, r.menusBeforeSecond).some(v => v.forward.length)).length,
    retainedRoutes: retained.length,
    shorterPrep: retained.filter(r => r.change < 0).length,
    earlierRelease: retained.filter(r => r.change + r.elapsed < 0).length,
    passChosen: count(r => r.next.choice === 'pass'),
    carryChosen: count(r => r.next.choice === 'carry'),
    newSight: count(r => r.delta.visibleAdded.length), newOffer: count(r => r.delta.offeredAdded.length),
    known: count(r => r.next.known.length), screened: count(r => r.next.screened.length),
    forward: count(r => r.next.forward.length), pressureDown: count(r => r.delta.pressureDelta < 0),
    pressureUp: count(r => r.delta.pressureDelta > 0),
    gained: count(r => r.delta.added.length), lost: count(r => r.delta.lost.length),
    freshBoth: fresh.length, gainedFresh: fresh.filter(r => r.delta.added.length).length,
    lostFresh: fresh.filter(r => r.delta.lost.length).length,
    teammatePlayed: rows.filter(r => r.recipient).length,
    firstTime: rows.filter(r => r.firstTime).length,
    receiverReranked: rows.filter(r => r.received).length,
    receiverUnknownMotion: rows.filter(r => r.received?.missingMotion.length).length,
    receiverMotionRecovered: rows.filter(r => r.received?.missingMotion.length && r.freshReceiver).length,
    receiverWithOutlet: rows.filter(r => r.received?.screened.length).length
  }
}

if (import.meta.main) {
  const [source, dir] = process.argv.slice(2)
  const { primary } = load(source)
  const report = { 4: [], 6: [] }
  for (const group of Object.values(Object.groupBy(primary, row => row.opening))) {
    const saved = JSON.parse(readFileSync(join(dir, group[0].opening + '.json')))
    assert.equal(saved.length, group.length)
    for (const row of group) {
      const { views } = saved.find(v => v.id === row.id && v.index === row.branch.index)
      const start = views.find(v => tick(v) === row.tick && actor(v) === row.self.id)
      assert.deepEqual(start.d, row.d)
      for (const seconds of [4, 6]) report[seconds].push(inspect(row, views, seconds))
    }
  }
  report.summary = {}
  for (const seconds of [4, 6]) {
    const group = test => describeGroup(report[seconds].filter((_, i) => test(report[4][i])))
    const repeat = r => r.request === 'carry' && r.repeated
    report.summary[seconds] = {
      pass: group(r => r.request === 'pass'), carry: group(r => r.request === 'carry'),
      repeated: group(repeat), noGain: group(r => repeat(r) && r.metres <= 0)
    }
  }
  console.log(JSON.stringify(report, null, 2))
}
