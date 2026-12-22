import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cover, type CoverFrame } from './danger.ts'
import { centred, course, gap, onPitch, seconds } from './motion.ts'
import { inBlock, starts, tracking } from './tracking.ts'

// Provider annotations stay separate from the simulation's control diagnostic.
// Use frame numbers to join the local Metrica tracks and corresponding event CSV.
function recoveries(dir: string, eventDir: string, game: number) {
  const { frames, names, complete } = tracking(dir, game, id => inBlock(id / 25))
  const csv = readFileSync(join(eventDir, 'Sample_Game_' + game + '_RawEventsData.csv'), 'utf8')
  const events = csv.trimEnd().split(/\r?\n/).slice(1).map((line, i) => {
    const row = line.split(',')
    assert.equal(row.length, 14)
    return { line: i + 2, team: row[0] === 'Home' ? 0 as const : 1 as const,
      kind: row[1], period: +row[3], tick: +row[4], time: +row[5], end: +row[7],
      player: row[0] + '-' + row[8].replaceAll(' ', ''), spot: centred(row[10], row[11]) }
  }).filter(e => e.kind !== 'CHALLENGE')
  let recoveries = 0, paired = 0, aligned = 0
  const cases = []
  for (const [k, gain] of events.entries()) {
    if (gain.kind !== 'RECOVERY' || !starts.some(t => gain.time >= t + 2 && gain.time <= t + seconds - 3)) continue
    recoveries++
    const previous = events[k - 1]
    if (previous?.kind !== 'BALL LOST' || previous.team === gain.team ||
        previous.period !== gain.period || Math.abs(previous.end - gain.time) > .4 + 1e-8) continue
    paired++
    const i = frames.findIndex(f => f.time === gain.time)
    assert.ok(i >= 50 && gain.time === gain.tick / 25 && frames[i].period === gain.period)
    const ball = frames[i].ball
    if (!ball || !gain.spot || gap(ball, gain.spot) > 2) continue
    aligned++
    const stop = events.slice(k + 1).find(e => e.kind === 'SET PIECE' || e.kind === 'BALL OUT' ||
      e.kind === 'FAULT RECEIVED' || (e.kind === 'RECOVERY' && e.team !== gain.team))?.time ?? Infinity
    const series: CoverFrame[] = []
    for (let j = i - 50; j <= i + 75; j++) {
      const f = frames[j]
      if (!complete[j] || f.period !== gain.period || !f.ball || !onPitch(f.ball) ||
          f.players.some((p, n) => !!p !== !!frames[i].players[n])) break
      const tick = Math.round(f.time * 25)
      assert.equal(tick, gain.tick + j - i)
      const players = f.players.flatMap((p, n) => p ? [{ ...p, id: names[n], keeper: false,
        team: names[n].startsWith('Home-') ? 0 as const : 1 as const }] : [])
      series.push({ tick, ball: f.ball, players })
    }
    if (series.length <= 50) continue
    const result = cover(series, { previous, gain, stop }, 0, 25)
    const [p, q, r] = [0, 25, 50].map(n => series[n].players.find(p => p.id === result.runner)!)
    cases.push({ line: gain.line, period: gain.period, offsetMetres: gap(ball, gain.spot),
      first: gap(p, q), second: gap(q, r), degrees: course(p, q, r), ...result })
  }
  const chances = cases.filter(x => x.status !== 'already' && x.status !== 'far')
  return { game, recoveries, paired, aligned, tracked: cases.length, chances: chances.length,
    illustratedLine: chances[0]?.line ?? null, cases }
}

if (import.meta.main) {
  const [dir, eventDir] = process.argv.slice(2)
  assert.ok(dir && eventDir, 'Provide the tracking and raw event CSV directories')
  console.log(JSON.stringify([1, 2].map(game => recoveries(dir, eventDir, game)), null, 2))
}
