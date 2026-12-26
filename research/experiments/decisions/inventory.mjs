import assert from 'node:assert/strict'
import { hash, hz, horizon, key } from './replay.mjs'

export function opposite(d) {
  const action = d.candidates[d.win].kick.action === 'carry' ? 'pass' : 'carry'
  const ranked = d.candidates.map((_, i) => i).sort((i, j) => d.candidates[j].utility - d.candidates[i].utility)
  const alt = ranked.find(i => d.candidates[i].kick.action === action)
  return { alt, rank: ranked.indexOf(alt) + 1 }
}

export function inventory({ control, frames, decisions }) {
  const groups = new Map(), runs = new Set(), excluded = {}
  let cursor = 0, impact = 0, sequence = 0, last
  const eligible = []
  for (const d of decisions) {
    const { tick, self } = d.belief
    // Frame t contains the preceding step's events. A contact produced by
    // command t, even at fraction zero, first appears in frame t + 1.
    while (cursor <= tick) {
      for (const e of frames[cursor++].events) {
        const stop = !['strike', 'touch', 'control'].includes(e.kind)
        if (e.kind !== 'control') impact++
        if (stop || last !== e.player) sequence++
        last = stop ? undefined : e.player
      }
    }
    const { candidates, win } = d
    const choice = candidates[win].kick.action
    const has = action => candidates.some(c => c.kick.action === action)
    const reason = tick + horizon * hz >= frames.length ? 'end' : !has('pass') ? 'noPass'
      : !has('carry') ? 'noCarry' : !['carry', 'pass'].includes(choice) ? 'otherWinner' : null
    if (reason) {
      excluded[reason] = (excluded[reason] ?? 0) + 1
      continue
    }
    const { alt, rank } = opposite(d)
    const row = { d, alt, impact, rank }
    eligible.push(row)
    const group = self.id + ':' + impact
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(row)
    runs.add(self.id + ':' + sequence)
  }

  // Retrospective sample. Choose within groups before sorting groups, so
  // repeated rankings do not give the group extra entries in the draw.
  const n = control.opening
  const priority = ({ d }) => hash('C1:' + n + ':' + d.belief.self.id + ':' + d.belief.tick)
  const order = g => hash('group:' + n + ':' + g)
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0
  const selected = []
  for (const g of [...groups.keys()].sort((a, b) => compare(order(a), order(b)))) {
    const row = groups.get(g).reduce((a, b) => priority(a) < priority(b) ? a : b)
    if (selected.every(x => Math.abs(x.d.belief.tick - row.d.belief.tick) >= horizon * hz))
      selected.push(row)
    if (selected.length === 6) break
  }
  assert.deepEqual(selected.map(x => key(x.d)), control.scout)
  assert.equal(hash(JSON.stringify(selected.map(row => ({ opening: n, ...row })))), control.menuDigest)
  if (n === 44) {
    const at = t => eligible.find(r => key(r.d) === 'away-10@' + t)
    assert(frames[464].events.some(e => e.decisionTick === 463 && e.time === 463 / hz))
    assert(at(463).impact < at(476).impact)
    assert.equal(groups.size, 158)
  }
  const summary = { opening: n, rankings: decisions.length, excluded, eligible: eligible.length,
    groups: groups.size, runs: runs.size }
  return { summary, selected }
}
