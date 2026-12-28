// Pilot only. Outcomes and replay geometry never enter the decision callback.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { frozenOpening, type Forecast } from '../../../../src/pass-forecast.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, observe, recordPossession, type Sample } from '../../../../src/possession.ts'
import { timingInput, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { compare } from '../../stopping/paired.ts'

const raw = readFileSync(new URL('../../stopping/results/policy.json', import.meta.url))
assert.equal(hash('sha256', raw), '875f3013cd166998fd623bf66b8a07d9d384e2f7d0dea57f5859124ebdfe1125')
const policy: Forecast = JSON.parse(raw.toString())
const neighbors = [1, 3, 5, 7, 9, 11, 13, 15]

// Start a fresh check per opening. Different past observations can justify
// different actions even if the last observation happens to be identical.
export function checkHistory() {
  const commands = new Map<string, number>()
  return (history: number[][], plan: number) => {
    const key = JSON.stringify(history)
    if (commands.has(key)) assert.equal(plan, commands.get(key), 'Same history produced different plans')
    commands.set(key, plan)
  }
}

// Combine the actual ball endpoints with interpolated defender positions.
// Minimize the relative distance inside each 20 Hz segment, including its ends.
export function inspect(samples: Sample[]) {
  const last = samples.at(-1)!
  const result = outcome(last)
  const [kick, next] = last.touches
  if (!result.clean || next?.player !== 'home-7') return { ...result, gap: null }
  const first = kick.time * TICK_HZ, end = next.time * TICK_HZ
  const defender = (i: number) => samples[i].frame.players.find(p => p.id === 'away-3')!
  let gap = Infinity
  for (let i = Math.floor(first); i < end; i++) {
    const a = defender(i), b = defender(i + 1)
    const lo = Math.max(0, first - i), hi = Math.min(1, end - i)
    const from = i <= first ? kick.position : samples[i].frame.ball
    const to = i + 1 >= end ? next.position : samples[i + 1].frame.ball
    const x = from.x - a.x - lo * (b.x - a.x), y = from.y - a.y - lo * (b.y - a.y)
    const dx = to.x - from.x - (hi - lo) * (b.x - a.x)
    const dy = to.y - from.y - (hi - lo) * (b.y - a.y)
    const t = Math.min(1, Math.max(0, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)))
    gap = Math.min(gap, Math.hypot(x + dx * t, y + dy * t))
  }
  assert.ok(Number.isFinite(gap))
  return { ...result, gap }
}

export function pilot(seed: number) {
  assert.ok(Number.isInteger(seed) && seed >= 3400000 && seed <= 3400499, 'Expected a pilot opening')
  const world = passStart(seed)
  const check = checkHistory()
  const openingView = timingInput(observe(world, world.players.find(p => p.id === 'home-8')!, false))
  const prefix = [openingView]
  const { reader: createReader } = frozenOpening(policy)
  // Exploratory clock control. Repeating the first view tells the reader
  // that speed is unchanged, which is itself evidence about the opponent.
  const clock = createReader()
  const staleStart = decisionTicks.find(() => clock.look(openingView).go)!
  return [...trainingRuns, ...neighbors].map(run => {
    const reader = createReader()
    const history: number[][] = []
    let plan = -1, start = -1
    const live = inspect(recordPossession(world, {
      ...passOptions(0, run),
      shouldStart(seen) {
        const x = timingInput(seen)
        const decision = reader.look(x)
        history.push(x)
        check(history, decision.start)
        if (decisionTicks[decision.index] <= run) {
          prefix[decision.index] ??= x
          assert.deepEqual(x, prefix[decision.index], 'Observation changed before a visible cue')
        }
        if (!decision.index) plan = decisionTicks[decision.start]
        if (decision.go) start = decisionTicks[decision.index]
        return decision.go
      },
    }))
    assert.ok(start >= 0 && plan >= 0)
    const fixed = (tick: number) => inspect(recordPossession(world, passOptions(tick, run)))
    const now = fixed(0), opening = plan ? fixed(plan) : now
    const stale = staleStart === plan ? opening : fixed(staleStart)
    if (start === plan) assert.deepEqual(live, opening)
    return { seed, run, plan, start, now, opening, live, staleStart, stale }
  })
}

type Row = ReturnType<typeof pilot>[number]
const win = (r: Row) => r.live.received && !r.now.received
const loss = (r: Row) => !r.live.received && r.now.received
const direct = (result: Row['live']) => result.gap !== null && result.gap >= .32

function summary(groups: Row[][], runs: readonly number[]) {
  const panel = groups.map(group => group.filter(r => runs.includes(r.run)))
  for (const group of panel) assert.deepEqual(group.map(r => r.run), runs)
  const rows = panel.flat()
  const totals = (arm: 'now' | 'opening' | 'live') => {
    const plays = rows.map(r => r[arm])
    return { received: plays.filter(p => p.received).length, clean: plays.filter(p => p.clean).length,
      direct: plays.filter(direct).length, defender: plays.filter(p => p.intercepted).length,
      loose: plays.filter(p => p.loose).length, retained: plays.filter(p => p.retained).length,
      failedPass: plays.filter(p => p.kickTime === null).length }
  }
  const paired = (score: (p: Row['live']) => boolean, base: 'now' | 'opening' | 'stale' = 'now') =>
    compare(rows.map(r => score(r.live)), rows.map(r => score(r[base])), runs.length)
  return { openings: panel.length, plays: rows.length, now: totals('now'), opening: totals('opening'),
    live: totals('live'), vsNow: paired(p => p.received), vsOpening: paired(p => p.received, 'opening'),
    vsStale: paired(p => p.received, 'stale'), staleChanges: panel.filter(([r]) => r.plan !== r.staleStart).length,
    cleanVsNow: paired(p => p.clean), directVsNow: paired(direct),
    revised: rows.filter(r => r.start !== r.plan).length,
    startCounts: decisionTicks.map(t => rows.filter(r => r.start === t).length),
    variableStarts: panel.filter(g => new Set(g.map(r => r.start)).size > 1).length,
    mixedOpenings: panel.filter(g => g.some(win) && g.some(loss)).length,
    rescuesAfterDeflection: rows.filter(r => win(r) && !r.live.clean).length,
    closeRescues: rows.filter(r => win(r) && r.live.gap !== null && !direct(r.live)).length,
    directRescues: rows.filter(r => win(r) && direct(r.live)).length,
    directLosses: rows.filter(r => loss(r) && direct(r.now)).length,
    lossesRetained: rows.filter(r => loss(r) && r.live.retained).length,
    byRun: runs.map(run => {
      const same = rows.filter(r => r.run === run)
      return { run, wins: same.filter(win).length, losses: same.filter(loss).length }
    }) }
}

if (import.meta.main) {
  const groups = Array.from({ length: 500 }, (_, i) => pilot(3400000 + i))
  const gains = groups.flatMap(group => group.filter(r => trainingRuns.some(t => t === r.run) && win(r))
    .map(r => ({ r, adjacent: group.filter(a => Math.abs(a.run - r.run) === 1) })))
  const swap = gains.find(g => g.adjacent.some(loss))
  console.log(JSON.stringify({ practiced: summary(groups, trainingRuns), stress: summary(groups, neighbors),
    oneTick: { gains: gains.length, alwaysWin: gains.filter(g => g.adjacent.every(win)).length,
      anyLoss: gains.filter(g => g.adjacent.some(loss)).length,
      anyStartChange: gains.filter(g => g.adjacent.some(a => a.start !== g.r.start)).length },
    firstReversal: swap && [swap.r, swap.adjacent.find(loss)],
    firstClose: gains.find(g => g.r.live.gap !== null && !direct(g.r.live))?.r }, null, 2))
}
