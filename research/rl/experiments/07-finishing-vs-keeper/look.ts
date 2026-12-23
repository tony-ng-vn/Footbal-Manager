// A closer look at the frozen forwards on demo chances. Nothing here is
// scored. It asks what the forwards do differently at the shot (when, from
// where, how far the keeper is from the ball's path) and where contact bursts
// sit relative to the shot. Research only. From the repository root:
//   node --no-warnings research/rl/experiments/07-finishing-vs-keeper/look.ts --count 600 \
//     --out research/rl/experiments/07-finishing-vs-keeper/logs/look.json
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { TICK_HZ } from '../../../../src/types.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import { seeds } from '../../core/seeds.ts'
import { episode, type Arm } from './drill.ts'

const { values: v } = parseArgs({ options: { count: { type: 'string', default: '600' }, out: { type: 'string' } } })
const policy = (file: string) => ({ net: JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')).net })
const arms: Record<string, { arm: Arm, limit: boolean }> = {
  ordinary: { arm: { kind: 'ordinary' }, limit: true },
  legal: { arm: { kind: 'learned', policy: policy('weights/final-legal.json') }, limit: true },
  'unlimited-on-legal-leg': { arm: { kind: 'learned', policy: policy('weights/final-unlimited.json') }, limit: true },
  unlimited: { arm: { kind: 'learned', policy: policy('weights/final-unlimited.json') }, limit: false },
}
const list = seeds('07-finishing-vs-keeper', 'demo', Number(v.count))
const goalX = regulation.length / 2, post = regulation.goalWidth / 2
const FORWARD = 'home-9', KEEPER = 'away-1'
const round = (x: number) => +x.toFixed(3)
const mean = (xs: number[]) => xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length) : null
const median = (xs: number[]) => xs.length ? round([...xs].sort((a, b) => a - b)[xs.length >> 1]) : null

// A shot is the forward's last strike of the chance when the boot moved at 6 m/s or more, as in lab.py.
type Shot = { time: number, range: number, ball: number, run: number, keeperAway: number, keeperOut: number, gap?: number, cross?: number, direct: number }
type Burst = { start: number, end: number, contacts: number, fastest: number, actions: string[] }
function look(seed: number, arm: Arm, limit: boolean) {
  const r = episode(seed, arm, { limit, condition: 'familiar', frames: true })
  const { frames, events } = r.replay!
  const first = frames[0].tick
  const contact = (e: typeof events[number]) => e.kind === 'touch' || e.kind === 'strike'
  const struck = r.bootSpeed >= 6 ? events.findLast(e => e.player === FORWARD && e.kind === 'strike' && e.speed === r.shotSpeed) : undefined
  let shot: Shot | undefined
  if (struck) {
    const i = Math.floor(struck.time * TICK_HZ + 1e-9) - first
    const keeper = frames[Math.min(i, frames.length - 1)].players.find(p => p.id === KEEPER)!
    const b = struck.position
    shot = { time: struck.time, range: r.shotRange, ball: r.shotSpeed, run: r.run, direct: r.direct,
      keeperAway: Math.hypot(keeper.x - b.x, keeper.y - b.y), keeperOut: goalX - keeper.x }
    // The ball's path from the two frames after the strike, unless someone else touched it by then.
    const a = frames[i + 1]?.ball, c = frames[i + 2]?.ball
    const touched = events.some(e => e.player !== FORWARD && contact(e) && e.time > struck.time && e.time <= (first + i + 2) / TICK_HZ + 1e-9)
    if (a && c && !touched && c.x - a.x > .05) {
      const dx = c.x - a.x, dy = c.y - a.y
      // How far the keeper stands from the path when the ball is struck, and where a straight path meets the goal line.
      if ((keeper.x - a.x) * dx + (keeper.y - a.y) * dy > 0) shot.gap = Math.abs((keeper.x - a.x) * dy - (keeper.y - a.y) * dx) / Math.hypot(dx, dy)
      shot.cross = a.y + (goalX - a.x) * dy / dx
    }
  }
  // A burst here: four or more of the forward's contacts, each within 0.1 s of the one before, while the chance is live.
  const mine = events.filter(e => e.player === FORWARD && contact(e) && e.time <= r.seconds + 1e-9)
  const bursts: Burst[] = []
  for (let k = 0; k < mine.length; k++) {
    let j = k
    while (j + 1 < mine.length && mine[j + 1].time - mine[j].time <= .1 + 1e-8) j++
    if (j - k + 1 < 4) continue
    const run = mine.slice(k, j + 1)
    bursts.push({ start: run[0].time, end: run.at(-1)!.time, contacts: run.length, fastest: Math.max(...run.map(e => e.speed ?? 0)),
      actions: run.map(e => e.action ?? 'none') })
    k = j
  }
  return { seed, direct: r.direct, ball: r.shotSpeed, shot, bursts, seconds: r.seconds, decisions: r.decisions }
}

const started = process.cpuUsage()
const rows = Object.fromEntries(Object.entries(arms).map(([name, a]) => [name, list.map(seed => look(seed, a.arm, a.limit))]))
const bins = [[0, .5], [.5, 1], [1, 2], [2, Infinity]]
const out: Record<string, unknown> = { note: 'Demo chances, familiar condition. Nothing here is a score.', seeds: [list[0], list.at(-1)], chances: list.length }
const summary: Record<string, unknown> = {}
for (const [name, played] of Object.entries(rows)) {
  const shots = played.flatMap(p => p.shot ? [p.shot] : [])
  const pathed = shots.filter(s => s.cross !== undefined), gapped = shots.filter(s => s.gap !== undefined)
  const scored = played.filter(p => p.direct), withBurst = scored.filter(p => p.bursts.length)
  const actions: Record<string, number> = {}
  for (const p of played) for (const b of p.bursts) for (const a of b.actions) actions[a] = (actions[a] ?? 0) + 1
  summary[name] = {
    legLimit: arms[name].limit, directGoals: scored.length, shots: shots.length, directGoalsPerShot: round(shots.filter(s => s.direct).length / Math.max(1, shots.length)),
    shotTime: { mean: mean(shots.map(s => s.time)), median: median(shots.map(s => s.time)) },
    range: mean(shots.map(s => s.range)), ballSpeed: mean(shots.map(s => s.ball)), runAtShot: mean(shots.map(s => s.run)),
    keeperFromBall: { mean: mean(shots.map(s => s.keeperAway)), median: median(shots.map(s => s.keeperAway)) },
    keeperOffHisLine: mean(shots.map(s => s.keeperOut)),
    keeperFromPath: { shots: gapped.length, mean: mean(gapped.map(s => s.gap!)), median: median(gapped.map(s => s.gap!)) },
    onTarget: { shots: pathed.length, share: round(pathed.filter(s => Math.abs(s.cross!) < post).length / Math.max(1, pathed.length)),
      fromCentre: mean(pathed.filter(s => Math.abs(s.cross!) < post).map(s => Math.abs(s.cross!))) },
    byKeeperFromPath: bins.map(([from, to]) => {
      const inside = gapped.filter(s => s.gap! >= from && s.gap! < to)
      return { from, to: Number.isFinite(to) ? to : null, shots: inside.length, directGoals: inside.filter(s => s.direct).length }
    }),
    bursts: {
      chancesWithBurst: played.filter(p => p.bursts.length).length, bursts: played.reduce((n, p) => n + p.bursts.length, 0),
      contactsInBursts: played.reduce((n, p) => n + p.bursts.reduce((m, b) => m + b.contacts, 0), 0), contactsByAction: actions,
      fastestBallInBurst: round(Math.max(0, ...played.flatMap(p => p.bursts.map(b => b.fastest)))),
      directGoalsWithBurst: withBurst.length,
      // Within half a second before the shot: the only place a burst could add speed to it.
      directGoalsWithBurstBeforeShot: withBurst.filter(p => p.shot && p.bursts.some(b => b.end >= p.shot!.time - .5 && b.start <= p.shot!.time + 1e-8)).length,
      goalBallSpeed: { withBurst: mean(withBurst.map(p => p.ball)), withoutBurst: mean(scored.filter(p => !p.bursts.length).map(p => p.ball)) },
    },
  }
}
// The same chances, where both this forward and the ordinary player got a shot away with a clear path.
const paired: Record<string, unknown> = {}
for (const name of Object.keys(arms).filter(n => n !== 'ordinary')) {
  const both = rows[name].flatMap((p, i) => {
    const o = rows.ordinary[i].shot
    return p.shot?.gap !== undefined && o?.gap !== undefined ? [[p.shot, o] as const] : []
  })
  const diff = (key: 'time' | 'range' | 'ball' | 'run' | 'keeperAway' | 'gap') => mean(both.map(([a, b]) => a[key]! - b[key]!))
  paired[name] = { chances: both.length, shotTime: diff('time'), range: diff('range'), ballSpeed: diff('ball'), runAtShot: diff('run'),
    keeperFromBall: diff('keeperAway'), keeperFromPath: diff('gap'), earlier: both.filter(([a, b]) => a.time < b.time - 1e-9).length,
    later: both.filter(([a, b]) => a.time > b.time + 1e-9).length }
}
const used = process.cpuUsage(started), all = Object.values(rows).flat()
Object.assign(out, { arms: summary, minusOrdinary: paired, usage: { label: 'look', chances: all.length,
  simulatedSeconds: round(all.reduce((n, p) => n + p.seconds, 0)), decisions: all.reduce((n, p) => n + p.decisions, 0),
  workerCpuSeconds: round((used.user + used.system) / 1e6) } })
if (v.out) writeFileSync(v.out, JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify(out))
