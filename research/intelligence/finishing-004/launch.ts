// Compare the ball's first measured path against the actual target of a
// powered strike. The only inputs to this measurement are saved replay data.
import { fileURLToPath } from 'node:url'
import { DT } from '../../../src/physics/types.ts'
import type { Replay } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { attempt, paired } from './approach.ts'
import { loadActor } from './individual.ts'
import type { Actor } from './policy.ts'
import { moments, type Moment } from './transfer.ts'

function measure(r: Replay, end: number, player: string, index: number) {
  const [hit, next] = r.events.filter(e => e.kind !== 'control')
  if (hit?.kind !== 'strike' || hit.player !== player || hit.time >= (end + 1) / TICK_HZ) return
  const tick = hit.time * TICK_HZ
  if (Math.abs(tick - Math.round(tick)) < 1e-8) return 'boundary'
  const frame = r.frames[Math.floor(tick) - r.frames[0].tick]
  const { aim } = frame.intents[index]
  if (!aim || frame.players[index].id !== player) throw Error('Missing target at the strike')
  const after = r.frames[Math.ceil((hit.time + DT) * TICK_HZ) - r.frames[0].tick]
  if (!after) return 'end'
  const t = after.tick / TICK_HZ
  if (next && next.time <= t) return 'another event'
  if (r.frameHits?.some(e => e.time >= hit.time && e.time <= t)) return 'frame impact'
  const dx = after.ball.x - hit.position.x, dy = after.ball.y - hit.position.y
  const x = aim.x - hit.position.x, y = aim.y - hit.position.y
  if (Math.hypot(dx, dy) < .001 || !Math.hypot(x, y)) return 'short'
  const degrees = Math.atan2(Math.abs(dx * y - dy * x), dx * x + dy * y) * 180 / Math.PI
  if (hit.speed === undefined || !Number.isFinite(degrees + hit.speed)) throw Error('Missing strike data')
  return { degrees, speed: hit.speed, aim, delay: t - hit.time, dx, dy, x, y }
}

function run(shot: Moment, actor: Actor) {
  let path: ReturnType<typeof measure>
  const { hit, powered, first, direct } = attempt(shot, actor, false, (r, end) => {
    path = measure(r, end, shot.first.self.id, shot.point.index)
  })
  if (powered !== !!path) throw Error('Disagreement on first powered contact')
  return { hit, powered, first, direct, path }
}

const file = fileURLToPath(new URL('open-play.json', import.meta.url))
const match = loadActor(file, 'match').actor, drill = loadActor(file, 'drill').actor
const start = 6044000, games = 128
type Trial = ReturnType<typeof run>
const rows: { seed: number, tick: number, player: string, a: Trial, b: Trial }[] = []
for (let seed = start; seed < start + games; seed++) {
  for (const shot of moments(seed)) {
    rows.push({ seed, tick: shot.point.tick, player: shot.first.self.id,
      a: run(shot, match), b: run(shot, drill) })
  }
}
const groups = [0, 1, 2, 3].map(mask => {
  const g = rows.filter(r => Number(r.a.powered) + 2 * Number(r.b.powered) === mask)
  const goals = g.filter(r => r.a.direct).length, control = g.filter(r => r.b.direct).length
  return { match: !!(mask & 1), drill: !!(mask & 2), n: g.length, goals, control, net: goals - control }
})
const paths = rows.flatMap(({ seed, a, b }) => {
  if (typeof a.path !== 'object' || typeof b.path !== 'object') return []
  return [{ seed, match: a.path, drill: b.path }]
})
function summary(pairs: typeof paths, key: 'degrees' | 'speed') {
  if (!pairs.length) return null
  const average = (k: 'match' | 'drill') => pairs.reduce((s, p) => s + p[k][key], 0) / pairs.length
  // paired() reports 100 times the input difference. Undo that scaling.
  const diff = paired(pairs, start, games, p => p.match[key] - p.drill[key])
  return { n: pairs.length, games: new Set(pairs.map(p => p.seed)).size,
    match: average('match'), drill: average('drill'), interval: diff.intervalPP.map(x => x / 100) }
}
const same = paths.filter(p => p.match.aim.x === p.drill.aim.x && p.match.aim.y === p.drill.aim.y)
const excluded = rows.filter(r => r.a.powered && r.b.powered &&
  (typeof r.a.path === 'string' || typeof r.b.path === 'string')).map(r => [r.seed, r.tick,
  typeof r.a.path === 'string' ? r.a.path : 'ok', typeof r.b.path === 'string' ? r.b.path : 'ok'])
console.log(JSON.stringify({ groups, excluded, error: summary(paths, 'degrees'),
  same: summary(same, 'degrees'), speed: summary(paths, 'speed'),
  goals: paired(rows, start, games, r => Number(r.a.direct) - Number(r.b.direct)),
  rows: process.argv.includes('--rows') ? rows : undefined }))
