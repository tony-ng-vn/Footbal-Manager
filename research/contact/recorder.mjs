// Node-only, in-memory taps for a disposable research process. The replay
// doesn't expose individual impulses (including simultaneous/rebound ones).
// Observe the actual solver once. No second solver or modified checkout.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { DT, MASS, RADIUS } from '../../src/physics/types.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { TICK_HZ } from '../../src/types.ts'

const substeps = Math.round(1 / (DT*TICK_HZ))
const solver = import.meta.resolve('../../src/small-match/rules/contact.ts')
let active

export function readSweep(incident,start,end) {
  if (active?.row) {
    active.row.incident = structuredClone(incident)
    active.row.start = start.map(b => ({ ...b }))
    active.row.end = end.map(b => ({ ...b }))
  }
}

// A ball can leave a loaded foot and come back off a post or a second
// player inside one step. Recoil changes the chord after each impact.
export function readBoundary(fraction,ball,start,end,frame = true) {
  const samples = active?.row?.boundaries
  if (!samples) return
  const feet = start.map((a,i)=>({
    x:a.x+fraction*(end[i].x-a.x), y:a.y+fraction*(end[i].y-a.y),
  }))
  samples.push({ fraction,frame,position:{ ...ball.position },feet })
}

// The solver keeps this short continuation private. The next step starts
// from the yielded boot, which may differ from the extrapolated endpoint.
export function readRecoil(i,start,end) {
  const sample = active?.row?.boundaries?.at(-1)
  if (!sample || (1-sample.fraction)*DT<=1e-9) return
  const a = start[i], b = end[i]
  sample.recoil ??= {}
  sample.recoil[i] = { x:b.x,y:b.y,vx:(b.x-a.x)/DT,vy:(b.y-a.y)/DT }
}

// Called after the single-precision commit but before recoil or another
// substep can change the path. Preserve resolve()'s original impulse order.
export function readImpact(fraction,incident,outgoing,impulses,start,end) {
  if (!active) return
  readBoundary(fraction,incident,start,end,false)
  const { step, hits } = active
  // Optional offline audit only. The resolver ranks unrounded changes in
  // speed before the mass multiplication below. Keep exact ties visible.
  if (active.ranks && impulses.length>1)
    active.ranks.push({ offset:hits.length, strengths:impulses.map(p=>p.strength) })
  const delta = (a,b) => ({ x:b.x-a.x, y:b.y-a.y, z:b.z-a.z })
  const scale = (v,s) => ({ x:v.x*s, y:v.y*s, z:v.z*s })
  const total = scale(delta(incident.velocity,outgoing.velocity),MASS)
  for (const { index, strike, normal:n, foot, change } of impulses) {
    const a = start[index], b = end[index]
    const v = { x:(b.x-a.x)/DT, y:(b.y-a.y)/DT, z:0 }
    const centre = { x:a.x+(b.x-a.x)*fraction, y:a.y+(b.y-a.y)*fraction }
    const p = incident.position
    const point = { x:p.x-RADIUS*n.x, y:p.y-RADIUS*n.y, z:p.z+RADIUS }
    const diff = delta(v,foot)
    // The nearest point on the disc moves as the line of centres turns.
    // This is a geometric locus, not a material velocity or a shoe landmark.
    const distance = Math.hypot(p.x-centre.x,p.y-centre.y)
    const relative = delta(v,incident.velocity)
    const tangent = (relative.y*n.x-relative.x*n.y)*(contactDistance-RADIUS)/distance
    const locus = { x:v.x-tangent*n.y, y:v.y+tangent*n.x, z:0 }
    // The single-free-contact branch omits change.z. Its entire impulse
    // belongs to that contact. Coupled changes are available before rounding.
    const impulse = change.z === undefined ? total : scale(change,MASS)
    hits.push(structuredClone({ step, fraction, index, kind:strike ? 'strike' : 'touch',
      centre, point, normal:n, travel:v, response:foot,
      gap:distance-contactDistance, locus, locusMismatch:Math.hypot(locus.x-foot.x,locus.y-foot.y),
      mismatch:Math.hypot(diff.x,diff.y,diff.z), normalMismatch:diff.x*n.x+diff.y*n.y,
      incident, outgoing, impulse, total, simultaneous:impulses.length,
      impulseSource:change.z === undefined ? 'single, rounded ball momentum' : 'coupled, individual before rounding',
      plant:b.plant, phase:b.phase, prepared:b.swing }))
  }
}

// Fail closed on source drift. The registration is removed before a single
// match runs. Only the named module is instrumented in this Node process.
export async function recorder() {
  let attached = false
  const hook = registerHooks({
    load(url,context,next) {
      const result = next(url,context)
      if (url !== solver) return result
      let source = result.source.toString()
      const after = (anchor,line) => {
        assert.equal(source.split(anchor).length,2,'Recheck probe location at '+anchor)
        source = source.replace(anchor,anchor+'\n'+line)
      }
      after('  const contacts: Contact[] = []','  readSweep(ball,start,end)')
      after('      elapsed += remaining * obstacle.frame.fraction',
        '      readBoundary(elapsed,ball,start,end)')
      after('    ball = resolved.ball\n    roundImpact(ball)',
        '    readImpact(elapsed,incident,ball,resolved.impulses,start,end)')
      after('      last = players[index].team','      readRecoil(index,start,end)')
      source = 'import {readSweep,readImpact,readBoundary,readRecoil} from '+JSON.stringify(import.meta.url)+'\n'+source
      attached = true
      return { ...result,source }
    },
  })
  let simulate
  try {
    simulate = (await import('../../src/small-match/engine.ts')).simulate
    assert(attached,'Start the recorder before importing the match')
  } finally {
    hook.deregister()
  }
  return function run({ options,from },{ keep = () => true, legs, boundaries = false, ranks } = {}) {
    const hits = [], rows = []
    let step = (from?.tick ?? 0)*substeps, row, spent
    function motor() {
      const move = options.motor()
      return (players,intents,...pitch) => {
        const start = keep(step) && players.map(p => ({ ...p }))
        const boots = move(players,intents,...pitch)
        row = start ? { step, before:start, players:players.map(p => ({ ...p })),
          commandTick:Math.floor(step/substeps), raw:boots.map(b => ({ ...b })),
          preparation:legs && players.map(p => legs.get(p.id)?.preparationSteps) } : undefined
        if (row && boundaries) row.boundaries = []
        if (row) rows.push(row)
        active = { step:step++,hits,row,ranks }
        return boots
      }
    }
    assert(!active)
    let replay
    try {
      replay = simulate({ ...options,motor },{ from,
        before(state) { spent = state.spent },
        inspect(end,ball,boots) {
          assert.equal(end,step)
          if (row) Object.assign(row,{ ball,boots,spent:[...spent] })
        },
      })
    } finally {
      active = undefined
    }
    let seen = 0, firstInSolve = 0
    const published = []
    const players = replay.frames[0].players
    for (const [eventIndex,e] of replay.events.entries()) {
      if (e.kind==='second-touch' || e.kind==='offside') {
        // The whistle follows the whole simultaneous solve. The offender
        // can be any of its players, including the first one recorded.
        const last = published.at(-1)
        assert.equal(last?.eventIndex,eventIndex-1)
        assert.equal(last.time,e.time)
        assert(hits.slice(firstInSolve,seen).some(h=>h.player===e.player && h.time===e.time),
          'Whistle does not match a published player in this solve')
        // Older engines could stop publishing mid-solve but finish the
        // entire step. Keep those hidden impulses out of the played list.
        while (hits[seen]?.step===last.step) {
          const h = hits[seen++]
          assert(h.fraction>=last.fraction)
          Object.assign(h,{ player:players[h.index].id,time:(h.step+h.fraction)*DT,
            afterWhistle:{ kind:e.kind,time:e.time,eventIndex } })
        }
        continue
      }
      if (e.kind !== 'strike' && e.kind !== 'touch') continue
      // Use the solver's own group size. A step can contain several
      // impacts, even when their times round to the same replay tick.
      if (seen && seen>=firstInSolve+hits[firstInSolve].simultaneous) firstInSolve = seen
      const hit = hits[seen++]
      assert.equal(hit.kind,e.kind)
      assert.equal(players[hit.index].id,e.player)
      assert(Math.abs((hit.step+hit.fraction)*DT-e.time)<1e-10)
      const v = hit.outgoing.velocity
      assert.equal(Math.fround(Math.hypot(v.x,v.y,v.z)),e.speed)
      Object.assign(hit,{ eventIndex,time:e.time,player:e.player,action:e.action })
      published.push(hit)
    }
    assert.equal(seen,hits.length)
    return { replay,hits:published,rows,resolved:hits }
  }
}
