// Could the experimental forward stroke have supplied the original response?
// A necessary one-axis check only. Never use it to choose a kick or set a hit.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { DT } from '../../src/physics/types.ts'
import { cos,sin } from '../../src/small-match/angles.ts'
import { limits } from './stroke.mjs'
import { recorder } from './recorder.mjs'

const { back,end,drive,brake,speed } = limits

// Minimum adjacent travel from/to rest at finite acceleration, excluding
// the step carrying the collision. Sum max(0, u - j a DT) DT for j >= 1.
export function ramp(u,a) {
  const n = Math.max(0,Math.ceil(u/(a*DT))-1)
  return DT*n*(u-a*DT*(n+1)/2)
}

function maximum(fits) {
  let low = 0, high = speed
  for (let k=0;k<42;k++) {
    const v = (low+high)/2
    if (fits(v)) low = v
    else high = v
  }
  return low
}

// Even moving contact along the stroke cannot remove this much travel.
// On a miss the leg has to stop without assistance from the ball.
const span = u=>ramp(u,drive)+u*DT+ramp(u,brake)
export const fastest = maximum(u=>span(u)<=end-back)

export function feasibility(row,hit) {
  const { index:i, fraction:f, response, centre } = hit
  assert.equal(row.step,hit.step)
  assert(f>=0 && f<=1)
  const a = row.before[i], b = row.players[i]
  assert.equal(b.id,hit.player)
  const x = cos(b.facing), y = sin(b.facing)
  const forward = v=>v.x*x+v.y*y
  const across = v=>v.y*x-v.x*y
  const v = { x:(b.x-a.x)/DT,y:(b.y-a.y)/DT }
  const off = { x:centre.x-a.x-v.x*DT*f,y:centre.y-a.y-v.y*DT*f }
  // Freeze the achieved yaw for this optimistic projection. Report the
  // ignored transverse component and any reverse requirement separately.
  const r = forward(off), u = forward(response)-forward(v)
  const result = { event:hit.eventIndex, time:hit.time, player:hit.player, action:hit.action,
    step:hit.step, fraction:f, prepared:hit.prepared, mismatch:hit.mismatch,
    reach:r, lateral:across(off), turn:(b.facing-a.facing)/DT, root:forward(v),
    relative:u, transverse:across(response)-across(v) }
  if (u<0 || r<back || r>end) return { ...result, excluded:true }
  const before = s=>ramp(s,drive)+s*DT*f
  const after = s=>ramp(s,brake)+s*DT*(1-f)
  const fits = s=>before(s)<=r-back && after(s)<=end-r
  return { ...result, driveRoom:r-back-before(u), brakeRoom:end-r-after(u),
    speedLimit:maximum(fits), spanRoom:end-back-span(u), exceeds:!fits(u)||u>speed }
}

function report({ rows,hits },source) {
  const at = new Map(rows.map(r=>[r.step,r]))
  const kicks = []
  let outside = 0, passive = 0
  // Keep event indices and order. A saved crop need not contain the
  // whole match, and a 20 Hz playback frame cannot replace this row.
  for (const h of hits) {
    const row = at.get(h.step)
    if (!row) { outside++; continue }
    if (h.kind==='strike') kicks.push(feasibility(row,h))
    else passive++
  }
  return { source, outside, passive, kicks }
}

if (import.meta.main) {
  const inputs = process.argv.slice(2)
  assert(inputs.length,'Pass a development seed or a saved recorder trace (.json or .json.gz)')
  const found = []
  const run = inputs.some(x=>/^\d+$/.test(x)) && await recorder()
  for (const input of inputs) {
    if (!/^\d+$/.test(input)) {
      const bytes = readFileSync(input)
      const trace = JSON.parse(input.endsWith('.gz') ? gunzipSync(bytes) : bytes)
      found.push(report(trace,{ seed:trace.seed??trace.meta?.seed, revision:trace.meta?.revision,
        sha256:hash('sha256',bytes) }))
      continue
    }
    const seed = Number(input)
    assert(Number.isSafeInteger(seed))
    const { play } = await import('../../src/small-match/index.ts')
    const { makeBrain } = await import('../../src/small-match/player.ts')
    const { support } = await import('../../src/small-match/team.ts')
    const { motor } = await import('../../src/small-match/movement.ts')
    const brain = makeBrain(support)
    const sample = run({ options:{ seed,brains:[brain,brain],motor } })
    const digest = replay=>hash('sha256',JSON.stringify(replay))
    const replay = digest(sample.replay)
    assert.equal(replay,digest(play(seed)))
    found.push(report(sample,{ seed,replay }))
  }
  console.log(JSON.stringify({ limits,fastest,found },null,2))
}
