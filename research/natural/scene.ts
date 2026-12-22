// Record short passages for the study page.
// node research/natural/scene.ts scan <seconds>          list same-moment receptions
// node research/natural/scene.ts save <name> <tick> <n>  both movements from one moment
// The match runs in its original mode up to the tick. Only then may the new
// movement take over, so both recordings share every position before it.
import { mkdirSync, writeFileSync } from 'node:fs'
import { match, reference } from '../../src/eleven/match.ts'
import { substeps } from '../../src/small-match/engine.ts'
import { setContinuous } from '../../src/small-match/continuous.ts'

const [mode, ...rest] = process.argv.slice(2)
const seed = Number(process.env.SEED ?? 83167)
function run(from: number, end: number, on: boolean, keep = 0) {
  setContinuous(on && from === 0)
  const frames: any[] = [], events: any[] = [], hits: any[] = []
  const turns: number[][] = []
  let sight: any[] = []
  const game = match(reference(seed), { seconds: end / 20, 
    turn(k, x, y, z) { if (k >= keep * substeps) turns[k - keep * substeps] = [x, y, z] },
    observe(v) { sight.push({ self: { id: v.self.id }, gaze: v.gaze, ball: v.ball }) } })
  for (const s of game) {
    const f: any = s.frame
    if (f.tick === from) setContinuous(on)
    if (f.tick >= keep) {
      frames.push({ tick: f.tick, players: f.players.map((p: any) => ({ id: p.id, team: p.team, number: p.number, keeper: p.keeper,
        x: p.x, y: p.y, facing: p.facing, speed: Math.hypot(p.vx, p.vy) })), ball: { ...f.ball },
      boots: f.boots, intents: f.intents, control: f.control, restart: f.restart, beliefs: sight })
      events.push(...s.events)
      hits.push(...s.frameHits ?? [])
    }
    sight = []
    if (f.tick >= end) break
  }
  setContinuous(false)
  return { frames, events, hits, turns }
}
function reception(r: ReturnType<typeof run>, passer: string, team: number, tick: number) {
  const e = r.events.find(e => e.time * 20 > tick && (e.player && e.player !== passer || ['out', 'restart', 'goal', 'offside'].includes(e.kind)))
  if (!e?.player || e.team !== team) return
  const t = Math.ceil(e.time * 20), at = (k: number) => r.frames[t + k - r.frames[0].tick]
  if (!at(24) || !at(-10)) return
  const i = at(0).players.findIndex((p: any) => p.id === e.player), me = at(0).players[i]
  const v = Array.from({ length: 21 }, (_, k) => at(k).players[i].speed)
  const net = Math.hypot(at(20).players[i].x - me.x, at(20).players[i].y - me.y)
  let turned = 0
  for (let k = -10; k < 20; k++) {
    const d = at(k + 1).players[i].facing - at(k).players[i].facing
    turned += Math.atan2(Math.sin(d), Math.cos(d))
  }
  const near = Math.min(...at(0).players.filter((p: any) => p.team !== team).map((p: any) => Math.hypot(p.x - me.x, p.y - me.y)))
  const lost = r.events.some(q => q.time > e.time && q.time < e.time + 1.2 && q.player && q.team !== team)
  return { player: e.player, kind: e.kind, t, min: Math.min(...v), at: v[0], net, turned, near, lost }
}
const f = (x: number) => x.toFixed(1)
if (mode === 'scan') {
  const seconds = Number(rest[0]), base = run(0, seconds * 20, false)
  const passes = base.events.filter(e => e.kind === 'strike' && e.action === 'pass')
  for (const p of passes) {
    const tick = Math.ceil(p.time * 20) + 1, a = reception(base, p.player, p.team, tick)
    if (!a || base.frames[a.t].players.find((q: any) => q.id === a.player).keeper) continue
    const next = run(tick, tick + 110, true, tick - 1), b = reception(next, p.player, p.team, tick)
    if (!b || b.player !== a.player) { console.log(tick, a.player, 'other outcome'); continue }
    console.log(tick, a.player, 'at', a.t, b.t, b.kind, 'near', f(b.near), '| old in', f(a.at), 'min', f(a.min), 'net', f(a.net), '| new in', f(b.at), 'min', f(b.min), 'net', f(b.net), 'turn', f(b.turned), b.lost ? 'LOST' : '')
  }
} else {
  const [name, tick, count] = [rest[0], Number(rest[1]), Number(rest[2])]
  mkdirSync('artifacts/natural/scenes', { recursive: true })
  const keep = Math.max(0, tick - 50)
  for (const [k, on] of [['old', false], ['new', true]] as const)
    writeFileSync(`artifacts/natural/scenes/${name}-${k}.json`, JSON.stringify({ seed, tick: tick - keep, first: keep, ...run(tick, tick + count, on, keep) }))
  console.log('saved', name)
}
