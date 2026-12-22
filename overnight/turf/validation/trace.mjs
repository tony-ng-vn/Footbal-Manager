// Read-only experiment. Compare free travel on paired inputs and swap
// only the settling fraction as a counterfactual. No solver source edits.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import '../original.mjs'

const src = pathToFileURL(process.cwd() + '/src/').href
const { DT } = await import(src + 'physics/types.ts')
const { advance: original } = await import(src + 'small-match/turf.ts')
// The original loader only substitutes the two exact, unqualified URLs.
const { advance: fixed } = await import(src + 'physics/motion.ts?frozen')
assert.notEqual(original, fixed)
const copy = b => ({position:{...b.position}, velocity:{...b.velocity}, spin:{...b.spin}})
const equal = (a,b) => ['position','velocity','spin'].every(k => ['x','y','z'].every(i => Object.is(a[k][i],b[k][i])))
const diff = (a,b) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z)
const digest = o => hash('sha256', JSON.stringify(o))
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').trim().split('\n').map(JSON.parse)
const validation = process.argv.includes('--validation')
const baseline = read(validation ? 'prefix-held-before.jsonl' : '../prefixes-before.jsonl')
const candidate = read(validation ? 'prefix-held-after.jsonl' : 'prefix-dev.jsonl')
assert.equal(baseline.length, 6)
assert.equal(candidate.length, 6)

let active
globalThis.observeFree = function(ball, env, h = DT) {
  const s = active
  const before = copy(ball), prior = copy(ball)
  const oldHit = original(prior, env, h)
  const hit = fixed(ball, env, h)
  assert.equal(hit, oldHit)
  const settled = hit && ball.position.z === 0 && ball.velocity.z === 0
  const kind = settled ? 'settled' : hit ? 'bounce' : before.position.z || before.velocity.z ? 'air' : 'ground'
  s.count[kind]++
  if (!equal(prior, ball)) {
    assert.ok(settled && prior.position.z === 0 && prior.velocity.z === 0, 'Divergence outside a settling interval')
    s.count.changed++
    // Find the first hit of the original constant-acceleration flight.
    // Starting at the plane needs a positive duration to trigger the impact.
    let lo = 0, hi = h
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2
      if (original(copy(before), env, mid)) hi = mid
      else lo = mid
    }
    const split = copy(before)
    assert.ok(original(split, env, hi))
    assert.equal(split.position.z, 0)
    assert.equal(split.velocity.z, 0)
    assert.equal(original(split, env, h - hi), false)
    const residual = Math.max(diff(ball.position, split.position), diff(ball.velocity, split.velocity), diff(ball.spin, split.spin))
    s.maxResidual = Math.max(s.maxResidual, residual)
    assert.ok(residual < 1e-10)
    s.pending.push({ h, flight: hi, remainder: h-hi, before, old: prior, corrected: copy(ball), residual })
  }
  // Selection uses only the physical event, never a hash or an outcome.
  if (s.restore && settled) {
    for (const key of ['position','velocity','spin']) Object.assign(ball[key], prior[key])
  }
  return hit
}
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === '../turf.ts' && ctx.parentURL === src + 'small-match/rules/contact.ts') {
      return { shortCircuit:true, url:'data:text/javascript,export const advance = globalThis.observeFree' }
    }
    return next(spec, ctx)
  }
})
const { match, reference } = await import(src + 'eleven/match.ts')
const { simulate, substeps } = await import(src + 'small-match/engine.ts')
const { motor } = await import(src + 'small-match/movement.ts')
const { makeBrain } = await import(src + 'small-match/player.ts')
const { support } = await import(src + 'small-match/team.ts')

function run(row, restore) {
  const { seed, players, seconds, homeDirection } = row
  const state = active = { restore, pending:[], changed: new Map(), turns:[], maxResidual:0,
    count:{ground:0,air:0,bounce:0,settled:0,changed:0} }
  function turn(step, x, y, z) {
    state.turns.push([step,x,y,z])
    if (state.pending.length) state.changed.set(step, state.pending.splice(0))
  }
  if (players === 6) {
    const brain = makeBrain(support, {})
    const replay = simulate({seed, seconds, brains:[brain,brain], motor}, {turn})
    assert.equal(digest(replay),row.replay)
    state.frames = replay.frames
    state.events = replay.events
  } else {
    const samples = [...match({...reference(seed),homeDirection},{seconds,turn})]
    state.frames = samples.map(s => s.frame)
    state.events = samples.flatMap(s => s.events)
    assert.equal(digest(samples),row.samples)
    assert.equal(digest(state.events),row.orderedEvents)
    assert.equal(digest(state.turns),row.turns)
  }
  assert.ok(state.count.ground && !state.pending.length)
  return state
}

function firstDiff(a,b) {
  const at = a.findIndex((v,i) => JSON.stringify(v) !== JSON.stringify(b[i]))
  return at === -1 && a.length !== b.length ? Math.min(a.length,b.length) : at
}
for (const [i,row] of candidate.entries()) {
  const oldRow = baseline[i]
  const {seed,players,homeDirection} = row
  assert.deepEqual([seed,players,homeDirection],[oldRow.seed,oldRow.players,oldRow.homeDirection])
  const fixedRun = run(row,false), prior = run(oldRow,true)
  const at = firstDiff(fixedRun.turns, prior.turns)
  const frame = firstDiff(fixedRun.frames, prior.frames), event = firstDiff(fixedRun.events, prior.events)
  const step = fixedRun.turns[at]?.[0]
  const changes = fixedRun.changed.get(step)
  let first = null
  if (at >= 0) {
    assert.equal(prior.turns[at][0], step)
    assert.ok(changes && prior.changed.get(step))
    assert.deepEqual(changes[0].before, prior.changed.get(step)[0].before)
    const last = prior.events.findLast(e => e.time <= (step+1)*DT && (e.kind === 'strike' || e.kind === 'touch'))
    const turnDelta = fixedRun.turns[at].slice(1).map((v,j) => v - prior.turns[at][j+1])
    const witness = changes.find(c => {
      const predicted = ['x','y','z'].map(k => {
        const delta = k === 'z' ? Math.fround(c.corrected.spin.z)-Math.fround(c.old.spin.z) : c.corrected.spin[k]-c.old.spin[k]
        return delta*c.h
      })
      return turnDelta.every((v,j) => Math.abs(v-predicted[j]) < 1e-11)
    })
    first = { step, tick:Math.floor(step/substeps), substep:step%substeps, last,
      firstChangedFreeStep:fixedRun.changed.keys().next().value, matchedTurn:!!witness,
      turnDelta, witness:witness??changes[0], frame, event, oldEvent:prior.events[event], newEvent:fixedRun.events[event] }
  }
  console.log(JSON.stringify({seed,players,homeDirection, corrected:fixedRun.count, restored:prior.count,
    maxResidual:Math.max(prior.maxResidual,fixedRun.maxResidual),first}))
}
