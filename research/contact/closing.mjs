// Audit the original pitch-plane effective boot. Positive normal components
// close the gap. A ball moving away from the boot has a negative contribution.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { DT } from '../../src/physics/types.ts'
import { OFFSET } from '../../src/possession.ts'
import { cos, sin } from '../../src/small-match/angles.ts'

export function closing(row,hit) {
  const { index:i,normal:n,travel,response,incident } = hit
  assert.equal(hit.step,row.step)
  const a = row.before[i], b = row.players[i]
  assert.equal(hit.player,b.id)
  const along = v=>v.x*n.x+v.y*n.y
  const root = ((b.x-a.x)*n.x+(b.y-a.y)*n.y)/DT
  const turn = OFFSET*((cos(b.facing)-cos(a.facing))*n.x+(sin(b.facing)-sin(a.facing))*n.y)/DT
  // Original reach rotates with the runner. Keep all other movement, such
  // as saved ankle offsets or within-step recoil, separate from that chord.
  const other = along(travel)-root-turn
  const swing = along(response)-along(travel)
  const ball = -along(incident.velocity)
  const total = along(response)+ball
  assert(Math.abs(swing-hit.normalMismatch)<1e-9)
  assert(Math.abs(root+turn+other+swing+ball-total)<1e-9)
  return { root,turn,other,swing,ball,total }
}

if (import.meta.main) {
  const [path,first='0',last=String(Number.MAX_SAFE_INTEGER)] = process.argv.slice(2)
  assert(path && Number.isSafeInteger(+first) && +first>=0 && Number.isSafeInteger(+last) && +last>=+first,
    'Supply a saved trace and optionally first and last event indices')
  const bytes = readFileSync(path)
  const { rows,hits } = JSON.parse(path.endsWith('.gz') ? gunzipSync(bytes) : bytes)
  const at = new Map(rows.map(r=>[r.step,r]))
  const data = []
  // Iterate the official solver sequence, including ties. Skip impulses
  // outside a cropped 120 Hz recording. Never reconstruct them from poses.
  for (const h of hits) {
    if (h.eventIndex<+first || h.eventIndex>+last || !at.has(h.step)) continue
    const r = at.get(h.step)
    data.push({ event:h.eventIndex,time:h.time,command:r.commandTick,published:r.commandTick+1,
      player:h.player,kind:h.kind,...closing(r,h),impulse:Math.hypot(h.impulse.x,h.impulse.y,h.impulse.z) })
  }
  assert(data.length,'No recorded impulses in that interval')
  console.log(Object.keys(data[0]).join(','))
  for (const item of data) console.log(Object.values(item).join(','))
}
