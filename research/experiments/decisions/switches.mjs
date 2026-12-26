// Temporary observation and receiver retention on the pinned C2 engine only.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { load } from './audit.mjs'
import controls from './controls.json' with { type: 'json' }
import { baseline, fork, key } from './replay.mjs'
import { inventory } from './inventory.mjs'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const status = f => f.reason ?? f.status
const persisted = x => JSON.parse(JSON.stringify(x))

// Price exactly the original kick at the later observation. Swap only the
// indicated parts of the actor's own forecast. No new sightings are supplied.
function compare(x, predicted, original) {
  const { belief, ball, boot, estimate, receiver, rivals, options, field, forecastRelease, passPath } = x
  function risk(body, motion) {
    const f = forecastRelease(body ? predicted.runner : belief.self, motion ? predicted.seen : ball,
      original, options, body ? predicted.boot : boot, structuredClone(motion ? predicted.state : estimate))
    if (f.status !== 'known') return status(f)
    return passPath(f.launch, receiver, rivals, field, f.delay)?.risk ?? 'out'
  }
  const actual = risk(false, false)
  if (!predicted || ball.age || ball.motionUnknown) return { actual }
  return {
    actual, body: risk(true, false), ball: risk(false, true), both: risk(true, true),
    playerError: distance(predicted.runner, belief.self), bootError: distance(predicted.boot, boot),
    ballError: distance(predicted.seen, ball),
    velocityError: Math.hypot(predicted.seen.vx - ball.vx, predicted.seen.vy - ball.vy)
  }
}

function probe(id, route, original, reference) {
  const { tick, target } = route
  let done = false, lastReset, current, checked
  const path = [], rankings = []
  const active = belief => !done && belief.tick >= tick && belief.self.id === id
  return {
    reference, rankings,
    before(at, events) {
      if (at > tick && events.some(e => e.player !== id || !['control', 'touch'].includes(e.kind))) done = true
    },
    start(belief, receiver) {
      if (active(belief) && belief.tick === tick && receiver?.id === target) return path
    },
    observe(x) {
      if (!active(x.belief) || x.receiver.id !== target) return
      if (x.recheck) checked = { tick: x.belief.tick, status: status(x.forecast) }
      else current = x
    },
    reset(belief, why) {
      if (active(belief) && belief.tick > tick) lastReset = { tick: belief.tick, ...why }
    },
    choose(d, facts) {
      if (!active(d.belief)) return
      const at = d.belief.tick
      const index = d.candidates.findIndex(c => c.kick.route?.id === target)
      const best = d.candidates[d.win]
      const offered = d.candidates[index]
      const prior = d.prior?.kick.route?.id
      const same = prior === target
      const state = current?.belief.tick === at ? current : undefined
      rankings.push({
        at, prior, reset: lastReset, checked: checked?.tick === at ? checked.status : undefined,
        winner: best.kick.route?.id ?? best.kick.action, pressure: facts.pressure,
        status: facts.routes.find(r => r.id === target)?.status ?? 'unlisted',
        risk: offered?.kick.route.risk, gap: offered && best.utility - offered.utility,
        comparison: state && index !== d.win ? compare(state, path[at - tick], original) : undefined
      })
      lastReset = undefined
      if (!same || !offered) done = true
      if (index === d.win) return
      if (!reference || done) { done = true; return }
      this.changedAt ??= at
      return index
    }
  }
}

const [source, timings, out] = process.argv.slice(2)
const { primary } = load(source)
mkdirSync(out)
for (const control of controls) {
  const { opening } = control
  const file = opening + '.json'
  const saved = JSON.parse(readFileSync(join(timings, file)))
  const base = baseline(control)
  const rows = []
  for (const { d } of inventory(base).selected) {
    const id = key(d)
    const { routes } = saved.find(s => s.id === id)
    if (!routes.length) continue
    const carry = primary.find(r => r.opening === opening && r.id === id && r.branch.plan.kick.action === 'carry')
    const menus = new Map()
    const held = fork(base, d, carry.branch.index, row => {
      if (row.belief.self.id === carry.self.id) menus.set(row.belief.tick, structuredClone(row))
    })
    assert.deepEqual(persisted(held.branch), carry.branch)
    for (const route of routes) {
      const { tick, target, selected, forward, later } = route
      const menu = menus.get(tick)
      const index = later.branch.index
      const original = menu.candidates[index].kick
      assert.equal(original.route.id, target)
      const ordinary = probe(carry.self.id, route, original)
      const replay = fork(held, menu, index, undefined, ordinary)
      assert.deepEqual(persisted(replay), later)
      const change = ordinary.rankings.find(r => r.winner !== target)
      const test = probe(carry.self.id, route, original, ordinary.frames)
      const retained = change && change.prior === target && change.risk !== undefined
        ? fork(held, menu, index, undefined, test) : undefined
      if (retained) {
        assert.equal(test.changedAt, change.at)
        assert.deepEqual(test.rankings.slice(0, ordinary.rankings.length), ordinary.rankings)
      }
      rows.push({ id, tick, target, selected, forward, risk: original.route.risk,
        rankings: ordinary.rankings, retried: test.rankings, retained })
    }
  }
  writeFileSync(join(out, file), JSON.stringify(rows))
  console.log(opening, rows.length, 'reproduced', rows.filter(r => r.retained).length, 'retained')
}
