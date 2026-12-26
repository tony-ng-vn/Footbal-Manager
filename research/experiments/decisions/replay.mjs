import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { loadEngine } from './engine.mjs'

const { match, reference, hz } = await loadEngine()
export { hz }
export const hash = text => createHash('sha256').update(text).digest('hex')
export const key = d => d.belief.self.id + '@' + d.belief.tick
export const horizon = 6

function simulate(control, seconds, decide, plan, probe) {
  const fixture = reference(control.seed)
  if (control.reverse) fixture.teams.reverse()
  const tune = (support, options, { role, plan }) => ({
    support, options: { ...options, pilotRole: role.duty, pilotPlan: plan }
  })
  globalThis.recordDecision = decide
  globalThis.recordPlan = plan
  globalThis.passProbe = probe
  try {
    return Array.from(match(fixture, { seconds, tune: [tune, tune] }))
  } finally {
    delete globalThis.recordDecision
    delete globalThis.recordPlan
    delete globalThis.passProbe
  }
}

export function baseline(control, observe) {
  const decisions = []
  const plans = new Map()
  const frames = simulate(control, 180, (d, facts) => {
    decisions.push(structuredClone(d))
    observe?.(d, facts)
  }, (belief, commitment) => {
    const latest = decisions.at(-1)
    if (latest && latest.belief.tick === belief.tick && latest.belief.self.id === belief.self.id)
      plans.set(key(latest), structuredClone(commitment))
  })
  assert.equal(hash(JSON.stringify(frames.flatMap(s => s.events))), control.events)
  return { control, frames, decisions, plans }
}

// Restore all memories and physical state from kickoff. Compare the entire
// prefix, the focal menu and the pre-execution state, including other intents.
export function replay(base, d, index, observe) {
  return fork(base, d, index, observe).branch
}

// A second choice must reproduce the first intervention and use its deadline.
export function fork(base, d, index, observe, probe) {
  const { tick, self } = d.belief
  const first = base.first
  if (first) {
    assert.equal(first.d.belief.self.id, self.id)
    assert(first.d.belief.tick < tick)
  }
  const end = (first?.d.belief.tick ?? tick) + horizon * hz
  const reranks = []
  let hits = 0, restored = 0, plan
  const frames = simulate(base.control, end / hz, (row, facts) => {
    if (first && key(row) === key(first.d)) {
      assert.deepEqual(row, first.d)
      restored++
      return first.index
    }
    if (row.belief.tick >= tick) observe?.(row, facts)
    if (row.belief.self.id !== self.id || row.belief.tick < tick) return
    if (row.belief.tick === tick) {
      assert.deepEqual(row, d)
      hits++
      return index
    }
    const pick = probe?.choose(row, facts) ?? row.win
    reranks.push({ tick: row.belief.tick, kick: row.candidates[pick].kick })
    return pick
  }, (belief, commitment) => {
    if (belief.tick === tick && belief.self.id === self.id) plan = structuredClone(commitment)
  }, probe)
  assert.equal(hits, 1)
  assert.equal(restored, first ? 1 : 0)
  assert.equal(frames.length, end + 1)
  const actor = frames[tick].frame.players.findIndex(p => p.id === self.id)
  assert(actor >= 0)
  const mask = sample => {
    const copy = structuredClone(sample)
    copy.frame.intents[actor] = null
    return copy
  }
  assert.deepEqual(mask(frames[tick]), mask(base.frames[tick]))
  const count = index === d.win ? probe?.changedAt ?? frames.length : tick
  if (probe) {
    if (probe.reference) {
      const limit = probe.changedAt ?? frames.length
      for (let i = tick; i < limit; i++) assert.deepEqual(frames[i], probe.reference[i], 'held prefix ' + i)
      if (probe.changedAt) assert.deepEqual(mask(frames[limit]), mask(probe.reference[limit]))
    } else probe.frames = frames
  }
  for (let i = 0; i < count; i++) assert.deepEqual(frames[i], base.frames[i], 'frame ' + i)

  const branch = trace(frames, d, index, plan, reranks)
  if (first) return { branch, events: eventsFrom(frames, first.d) }
  return { control: base.control, frames, first: { d, index }, branch }
}

export function originalTrace(base, d) {
  const { self, tick } = d.belief
  const reranks = base.decisions.filter(r => r.belief.self.id === self.id &&
    r.belief.tick > tick && r.belief.tick <= tick + horizon * hz)
    .map(r => ({ tick: r.belief.tick, kick: r.candidates[r.win].kick }))
  return trace(base.frames, d, d.win, base.plans.get(key(d)), reranks)
}

function trace(frames, d, index, plan, reranks) {
  assert.deepEqual(plan.kick, d.candidates[index].kick)
  return { index, plan, reranks, events: eventsFrom(frames, d) }
}

function eventsFrom(frames, d) {
  const { tick, self } = d.belief
  const actor = frames[tick].frame.players.findIndex(p => p.id === self.id)
  const command = t => frames[t].frame.intents[actor]
  return frames.slice(tick + 1, tick + horizon * hz + 1).flatMap(s => s.events).map(e => {
    if (e.player !== self.id || e.kind !== 'strike') return e
    const cmd = command(e.decisionTick)
    return { ...e, aimTick: cmd.chosenAt, intendedReceiver: cmd.route?.id ?? null }
  })
}
