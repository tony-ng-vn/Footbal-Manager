// Offline only. Compare physical openings separately from the player's observation.
// Read a replay from stdin. Tick is relative to the start of that recording.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { MatchFrame, Point, Runner } from '../../../src/small-match/model.ts'
import { loadActor } from './individual.ts'
import { finishAt } from './policy.ts'
import { moments } from './transfer.ts'

function geometry(players: Runner[], ball: Point, i: number, aim: Point) {
  const p = players[i], sign = Math.sign(aim.x)
  const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  const r = {
    forward: sign * (aim.x - p.x), across: Math.abs(p.y - aim.y), ballToTarget: gap(ball, aim),
    speed: Math.hypot(p.vx, p.vy), playerGap: gap(p, ball), vx: sign * p.vx,
    opponentGap: Math.min(...players.filter(t => t.team !== p.team).map(t => gap(t, ball))),
  }
  if (!sign || !Object.values(r).every(Number.isFinite)) throw Error('Expected a measured approach to goal')
  return r
}

const tape: { frames: MatchFrame[] } = JSON.parse(readFileSync(0, 'utf8'))
const frame = tape.frames.find(f => f.tick === Number(process.argv[2]))
if (!frame) throw Error('Pass a local tick and shooter ID')
const i = frame.players.findIndex(p => p.id === process.argv[3])
const intent = frame.intents[i]
if (intent?.action !== 'shoot' || !intent.aim) throw Error('Expected a shot request at this tick')
const sample = geometry(frame.players, frame.ball, i, intent.aim)

const path = fileURLToPath(new URL('open-play.json', import.meta.url))
const record = JSON.parse(readFileSync(path, 'utf8'))
if (process.env.FINISHING_REV !== record.revision) throw Error('Pin the practice simulator with snapshot.mjs')
const { actor, seed: fit, selected } = loadActor(path, 'match')
const rows: (ReturnType<typeof geometry> & { seed: number })[] = []
const opponents = { eligible: 0, changed: 0 }, velocity = { eligible: 0, changed: 0 }
for (let seed = 6041000; seed <= 6041191; seed++) {
  for (const { cp, first, point, aim } of moments(seed)) {
    const { players, ball } = cp.state
    rows.push({ seed, ...geometry(players, ball.position, point.index, aim) })

    // Hold the tactical decision and the rest of this first observation fixed.
    const ref = finishAt(first, actor, aim)
    function check(test: typeof opponents, view: typeof first) {
      test.eligible++
      const v = finishAt(view, actor, aim)
      if (ref.target.x !== v.target.x || ref.target.y !== v.target.y ||
          ref.facing !== v.facing || ref.swing !== v.swing) test.changed++
    }
    const teammates = first.others.filter(p => p.team === first.self.team)
    if (teammates.length < first.others.length) check(opponents, { ...first, others: teammates })
    if (first.ball && (first.ball.vx || first.ball.vy))
      check(velocity, { ...first, ball: { ...first.ball, vx: 0, vy: 0 } })
  }
}
if (rows.length !== record.practice_count) throw Error('Unexpected practice panel')
const ranges = Object.fromEntries((Object.keys(sample) as (keyof typeof sample)[]).map(key => {
  const x = rows.map(r => r[key])
  return [key, { min: Math.min(...x), max: Math.max(...x), atLeast: x.filter(v => v >= sample[key]).length }]
}))
const wide = rows.flatMap((r, j) => r.forward >= sample.forward && r.across >= sample.across ? [j] : [])
const pressured = wide.filter(j => rows[j].opponentGap <= sample.opponentGap)
const games = (indices: number[]) => new Set(indices.map(j => rows[j].seed)).size
console.log(JSON.stringify({ fit, selected, openings: rows.length, sample, ranges, opponents, velocity,
  wide: wide.length, wideGames: games(wide), pressured, pressuredGames: games(pressured) }))
