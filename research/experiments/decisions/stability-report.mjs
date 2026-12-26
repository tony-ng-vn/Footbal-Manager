import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const live = e => ['touch', 'strike', 'control'].includes(e.kind)
const key = (player, tick) => player + '@' + tick

// A deflection can spoil delivery without determining who plays next.
function nextPlay(events, index, target) {
  const strike = events[index]
  let deflected = false
  for (let i = index + 1; i < events.length; i++) {
    const next = events[i]
    if (!live(next)) return 'stopped'
    if (next.kind === 'touch') {
      if (next.player !== target) deflected = true
      continue
    }
    if (next.time === strike.time || events[i + 1]?.time === next.time) return 'review'
    if (next.team !== strike.team) return 'opponent'
    if (next.player === strike.player) return 'self'
    return next.player === target && !deflected ? 'clean' : 'otherTeamPlay'
  }
  return 'pending'
}

export function summarize({ seed, reverse, mode, events, trace }, completion = false) {
  const stats = {
    seed, reverse: Number(reverse), mode, plans: 0, passPlans: 0, carryPlans: 0,
    expiry: 0, predictable: 0, both: 0, errorOnly: 0, retained: 0,
    passTravel: 0, passExpiry: 0, passError: 0, checks: 0, shifted: 0,
    beforeStrikeExpiry: 0, beforeStrikeError: 0, beforeStrikeSwitch: 0,
    travelSameTarget: 0, travelToCarry: 0,
    alerts: 0, switched: 0, passPlansStruck: 0, passes: 0, clean: 0, otherTeamPlay: 0,
    self: 0, opponent: 0, stopped: 0, pending: 0, review: 0, carries: 0,
    chains: 0, longest: 0, repeats: 0, noGain: 0, reused: 0, reusedNoGain: 0,
    keptBetween: 0, keptBetweenNoGain: 0, postStrikeTravel: 0, postStrikePassTravel: 0
  }
  if (completion) Object.assign(stats, {
    expireSameTarget: 0, expireToCarry: 0, afterCarry_self: 0, afterCarry_opponent: 0,
    afterCarry_otherTeamPlay: 0, afterCarry_stopped: 0, afterCarry_pending: 0, afterCarry_review: 0
  })
  const kept = new Map(), resets = [], firstStrike = new Map()
  const commands = new Map(), plans = new Map(), struck = new Set()
  for (const row of trace) {
    const id = key(row.player, row.tick)
    if (row.kind === 'plan') {
      assert(!plans.has(id))
      plans.set(id, row)
      stats.plans++
      if (row.action === 'pass') stats.passPlans++
      if (row.action === 'carry') stats.carryPlans++
    }
    if (row.kind === 'command') {
      assert(!commands.has(id))
      commands.set(id, row)
    }
    if (row.kind === 'risk') {
      stats.checks++
      if (row.shifted) stats.shifted++
      if (row.before < .5 && row.after >= .5) {
        stats.alerts++
        if (row.switched) {
          stats.switched++
          resets.push({ ...row, action: 'pass', cause: 'switch' })
        }
      }
    }
    if (row.kind !== 'check') continue
    if (!row.reset) {
      stats.retained++
      if (row.travel > .7) {
        const plan = key(row.player, row.start)
        if (!kept.has(plan)) kept.set(plan, [])
        kept.get(plan).push(row.tick)
      }
      continue
    }
    const cause = row.expired ? 'expiry' : row.error <= .7 ? 'predictable'
      : row.travel > .7 ? 'both' : 'errorOnly'
    stats[cause]++
    resets.push({ ...row, cause })
    if (row.action === 'pass') {
      if (row.expired) stats.passExpiry++
      else if (row.error <= .7) stats.passTravel++
      else stats.passError++
    }
  }

  let prev, length = 0
  for (const [i, e] of events.entries()) {
    if (prev && (!live(e) || e.player !== prev.player)) prev = undefined
    if (e.kind !== 'strike') continue
    const command = commands.get(key(e.player, e.decisionTick))
    const last = prev
    prev = undefined
    if (!command) {
      if (e.action === 'pass' || e.action === 'carry') assert.equal(events[i - 1]?.kind, 'restart')
      continue
    }
    assert.equal(command.action, e.action)
    const id = key(e.player, command.start)
    const plan = plans.get(id)
    assert.equal(plan.action, e.action)
    if (!firstStrike.has(id)) firstStrike.set(id, e.decisionTick)
    if (e.action === 'pass') {
      if (!command.target) continue
      assert.equal(command.target, plan.target)
      struck.add(id)
      stats.passes++
      stats[nextPlay(events, i, command.target)]++
    } else if (e.action === 'carry') {
      stats.carries++
      if (completion) stats['afterCarry_' + nextPlay(events, i)]++
      prev = { ...e, id }
      length = last ? length + 1 : 1
      stats.longest = Math.max(stats.longest, length)
      if (!last) continue
      if (length === 2) stats.chains++
      stats.repeats++
      const noGain = (e.position.x - last.position.x) * (e.team ? -1 : 1) <= 0
      if (noGain) stats.noGain++
      if (id === last.id) {
        stats.reused++
        if (noGain) stats.reusedNoGain++
        if (kept.get(id)?.some(t => t > last.decisionTick && t <= e.decisionTick)) {
          stats.keptBetween++
          if (noGain) stats.keptBetweenNoGain++
        }
      }
    }
  }
  // A motion reset can retire a spent plan or immediately choose the same
  // recipient. Neither implies that a pass opportunity was abandoned.
  for (const r of resets) {
    if (firstStrike.get(key(r.player, r.start)) < r.tick) {
      if (r.cause === 'predictable') {
        stats.postStrikeTravel++
        if (r.action === 'pass') stats.postStrikePassTravel++
      }
    } else if (r.action === 'pass') {
      const next = plans.get(key(r.player, r.tick))
      if (r.cause === 'expiry') {
        stats.beforeStrikeExpiry++
        if (completion && r.target && next?.target === r.target) stats.expireSameTarget++
        if (completion && next?.action === 'carry') stats.expireToCarry++
      } else if (r.cause === 'switch') stats.beforeStrikeSwitch++
      else if (r.cause === 'predictable') {
        if (r.target && next?.target === r.target) stats.travelSameTarget++
        if (next?.action === 'carry') stats.travelToCarry++
      } else stats.beforeStrikeError++
    }
  }
  stats.passPlansStruck = struck.size
  return stats
}

// Verify after play. No world events were supplied to the decision maker.
export function verifyClears({ trace, events }) {
  const impacts = new Map()
  for (const event of events) {
    if (event.kind === 'strike') impacts.set(key(event.player, event.decisionTick), event.action)
  }
  const commands = new Map()
  const cleared = new Set()
  for (const r of trace) {
    if (r.kind === 'command') commands.set(key(r.player, r.tick), r)
    if (r.kind !== 'clear') continue
    const prior = key(r.player, r.tick - 1)
    assert.equal(impacts.get(prior), r.action, prior)
    if (r.action !== 'shoot') {
      const command = commands.get(prior)
      assert.equal(command?.start, r.start, prior)
      assert(command.swing > 0)
    }
    assert(!cleared.has(prior))
    cleared.add(prior)
  }
  for (const [id, command] of commands) {
    if (command.swing > 0 && impacts.has(id)) assert(cleared.has(id), id)
  }
  return cleared.size
}

// Count decisions separately from distinct carry impacts. A passive touch
// starts a different context even if it was the same player's boot.
export function steering({ trace, events }) {
  const stats = { coast: 0, pursue: 0, coastAfterCarry: 0, pursueAfterCarry: 0 }
  const carries = new Set()
  let i = 0, impact
  for (const r of trace) {
    if (r.kind !== 'steer') continue
    assert(r.rule === 'coast' || r.rule === 'pursue')
    stats[r.rule]++
    while (i < events.length) {
      const e = events[i]
      if (e.kind === 'strike' || e.kind === 'touch') {
        assert(Number.isInteger(e.decisionTick))
        if (e.decisionTick >= r.tick) break
        impact = e
      } else {
        if (e.time > r.tick / 20) break
        if (!live(e)) impact = undefined
      }
      i++
    }
    if (impact?.player === r.player && impact.kind === 'strike' && impact.action === 'carry') {
      stats[r.rule + 'AfterCarry']++
      carries.add(impact)
    }
  }
  return { ...stats, affectedCarries: carries.size }
}

if (import.meta.main) {
  const rows = []
  const [control, extra, pursuit] = process.argv.slice(2)
  const modes = pursuit ? ['coast', 'pursue', 'together'] : extra ? ['live', 'path', 'clear', 'both'] : ['live', 'path']
  for (let seed = 2519401; seed <= 2519412; seed++) {
    for (const reverse of [0, 1]) for (const mode of modes) {
      const name = [seed, reverse, mode].join('-')
      const retired = !!pursuit || mode === 'clear' || mode === 'both'
      const input = JSON.parse(readFileSync(join(pursuit ?? (retired ? extra : control), name + '.json')))
      assert.equal(input.revision, 'fffb848a24746b03745b3b153a26024e5aefe2d6')
      const row = summarize(input, !!extra)
      assert.deepEqual([row.seed, row.reverse, row.mode], [seed, reverse, mode])
      if (extra) row.cleared = retired ? verifyClears(input) : 0
      if (pursuit) Object.assign(row, steering(input))
      rows.push(row)
    }
  }
  console.log(Object.keys(rows[0]).join(','))
  for (const row of rows) console.log(Object.values(row).join(','))
}
