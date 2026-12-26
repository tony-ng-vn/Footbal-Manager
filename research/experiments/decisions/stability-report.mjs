import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const live = e => ['touch', 'strike', 'control'].includes(e.kind)
const key = (player, tick) => player + '@' + tick

// A deflection can spoil delivery without determining who plays next.
function delivery(events, index, target) {
  const pass = events[index]
  let deflected = false
  for (let i = index + 1; i < events.length; i++) {
    const next = events[i]
    if (!live(next)) return 'stopped'
    if (next.kind === 'touch') {
      if (next.player !== target) deflected = true
      continue
    }
    if (next.time === pass.time || events[i + 1]?.time === next.time) return 'review'
    if (next.team !== pass.team) return 'opponent'
    if (next.player === pass.player) return 'self'
    return next.player === target && !deflected ? 'clean' : 'otherTeamPlay'
  }
  return 'pending'
}

export function summarize({ seed, reverse, mode, events, trace }) {
  const stats = {
    seed, reverse: Number(reverse), mode, plans: 0, passPlans: 0, carryPlans: 0,
    expiry: 0, predictable: 0, both: 0, errorOnly: 0, retained: 0,
    passTravel: 0, passExpiry: 0, passError: 0, checks: 0, shifted: 0,
    alerts: 0, switched: 0, passPlansStruck: 0, passes: 0, clean: 0, otherTeamPlay: 0,
    self: 0, opponent: 0, stopped: 0, pending: 0, review: 0, carries: 0,
    chains: 0, longest: 0, repeats: 0, noGain: 0, reused: 0, reusedNoGain: 0
  }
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
        if (row.switched) stats.switched++
      }
    }
    if (row.kind !== 'check') continue
    if (!row.reset) { stats.retained++; continue }
    const cause = row.expired ? 'expiry' : row.error <= .7 ? 'predictable'
      : row.travel > .7 ? 'both' : 'errorOnly'
    stats[cause]++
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
    if (!command) continue // Restart or another action, including a winding-down foot.
    assert.equal(command.action, e.action)
    const id = key(e.player, command.start)
    const plan = plans.get(id)
    assert.equal(plan.action, e.action)
    if (e.action === 'pass') {
      if (!command.target) continue
      assert.equal(command.target, plan.target)
      struck.add(id)
      stats.passes++
      stats[delivery(events, i, command.target)]++
    } else if (e.action === 'carry') {
      stats.carries++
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
      }
    }
  }
  stats.passPlansStruck = struck.size
  return stats
}

if (import.meta.main) {
  const rows = []
  for (let seed = 2519401; seed <= 2519412; seed++) {
    for (const reverse of [0, 1]) for (const mode of ['live', 'path']) {
      const name = [seed, reverse, mode].join('-')
      const input = JSON.parse(readFileSync(join(process.argv[2], name + '.json')))
      const row = summarize(input)
      assert.deepEqual([row.seed, row.reverse, row.mode], [seed, reverse, mode])
      rows.push(row)
    }
  }
  console.log(Object.keys(rows[0]).join(','))
  for (const row of rows) console.log(Object.values(row).join(','))
}
