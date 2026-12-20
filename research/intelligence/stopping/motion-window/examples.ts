// Read only development games. Verify the drawn geometry against each score.
import assert from 'node:assert/strict'
import type { Belief, Intent, MatchFrame, Point, Team } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { clearance, combined, earlier, recent, seconds } from './forecast.ts'
import { observeMinute, duration } from './observe.ts'

const { match, reference } = await import(new URL('../../../../src/eleven/match.ts', import.meta.url).href)
const point = ({ x, y }: Point) => ({ x, y })
const keys = ['late', 'early', 'combined', 'still', 'actual'] as const
type RecordAt = { view: Belief, plan: Intent }

function minute(seed: number, team: Team, press: number) {
  const config = reference(seed)
  config.teams[1].plan.press = press
  if (team) config.teams.reverse()
  const views: Map<string, RecordAt>[] = []
  const frames: MatchFrame[] = []
  const { rows } = observeMinute(team, function* (observe) {
    const collect = (view: Belief, plan: Intent) => {
      observe!(view, plan)
      if (view.self.team !== team) return
      views[view.tick] ??= new Map()
      views[view.tick].set(view.self.id, { view, plan })
    }
    for (const sample of match(config, { seconds: duration, observe: collect })) {
      frames.push(sample.frame)
      yield sample
    }
  }, false)

  return rows.flatMap(row => {
    const { player, tick, gap } = row
    if (!gap || gap.still > 4 || gap.combined === gap.late) return []
    const { view, plan } = views[tick].get(player)!
    const a = point(view.ball!), b = point(plan.aim!)
    const previous = (id: string, time: number) => views[tick - time * TICK_HZ].get(player)!.view.others
      .find(p => p.id === id && p.age === 0)
    const tracks = view.others.flatMap(p => {
      if (p.team === team || p.age !== 0) return []
      const first = previous(p.id, earlier), second = previous(p.id, recent)
      if (!first || !second) return []
      const project = ({ vx, vy }: { vx: number, vy: number }) => ({ x: p.x + seconds * vx, y: p.y + seconds * vy })
      const long = { vx: (p.x - first.x) * (1 / earlier), vy: (p.y - first.y) * (1 / earlier) }
      const future = frames[tick + seconds * TICK_HZ].players.find(q => q.id === p.id)!
      return [{ id: p.id, first: point(first), second: point(second), still: point(p),
        late: project(p), early: project(long), combined: project(combined(p, long)), actual: point(future) }]
    })
    assert.equal(tracks.length, row.paired)
    for (const key of keys) assert.equal(clearance(a, b, tracks.map(t => t[key])), gap[key])
    const change = Math.abs(gap.combined - gap.actual) - Math.abs(gap.late - gap.actual)
    if (change === 0) return []
    return [{ seed, press, at: tick / TICK_HZ, player, a, b, gap, tracks, improved: change < 0,
      choices: { late: row.late, early: row.early, combined: row.combined, still: row.still } }]
  })
}

// The first smaller and first larger error within 4 m of a paired rival,
// separately per pressing instruction. The report gives both equal space.
const cases = []
for (const press of [.64, .86]) {
  const selected = new Map<boolean, ReturnType<typeof minute>[number]>()
  for (let seed = 78501000; seed <= 78501031 && selected.size < 2; seed++) {
    for (const team of [0, 1] as const) {
      for (const item of minute(seed, team, press)) {
        if (!selected.has(item.improved)) selected.set(item.improved, item)
      }
      if (selected.size === 2) break
    }
  }
  for (const improved of [true, false]) if (selected.has(improved)) cases.push(selected.get(improved)!)
}
console.log(JSON.stringify(cases))
