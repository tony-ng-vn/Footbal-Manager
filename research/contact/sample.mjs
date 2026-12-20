// Read a published Replay as data. Never simulate its starting seed or
// infer an impulse from two frames that may straddle several collisions.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { contactDistance } from '../../src/small-match/model.ts'

const [file, id, at, seconds] = process.argv.slice(2)
const { hz, offset = 0, frames, events, frameHits = [] } = JSON.parse(gunzipSync(readFileSync(file)))
const start = Number(at), finish = start + Number(seconds)
const inside = t => t >= start - 1e-9 && t <= finish + 1e-9
const number = n => Number(n.toFixed(6))
const samples = []
for (const f of frames) {
  const t = (offset + f.tick) / hz
  if (!inside(t)) continue
  const i = f.players.findIndex(p => p.id === id)
  const p = f.players[i], b = f.boots[i], command = f.intents[i]
  const turn = command.facing - p.facing
  samples.push({ t, tick:f.tick+offset, action:command.action, request:number(command.swing),
    prepared:number(b.swing), plant:b.plant, turnLeftRad:number(Math.atan2(Math.sin(turn),Math.cos(turn))),
    gapXYmm:number((Math.hypot(b.x-f.ball.x,b.y-f.ball.y)-contactDistance)*1000),
    clearanceZ:number(f.ball.z), vx:number(p.vx), vy:number(p.vy) })
}
if (!samples.length) throw Error('Supply replay.json.gz, player ID, match seconds and duration in seconds')
console.table(samples)
// Stable sort retains source order within each array. There is no joint
// index to distinguish ties across the two different recording channels.
console.table([events,frameHits].flatMap((source,k) => source.map((e,index) => ({
  t:e.time + offset/hz, stream:k ? 'frameHits' : 'events', index,
  kind:e.kind ?? e.part, player:e.player, action:e.action, ballSpeed:e.speed,
}))).filter(e => inside(e.t)).sort((a,b) => a.t-b.t))
