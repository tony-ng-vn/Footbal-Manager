// Offline only. Export the period engine and frozen policies as in finishing.md.
// Neither a controller nor the observer can set the result of a collision.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { field } from '../../src/small-match/model.ts'
import { atan2, cos, sin } from '../../src/small-match/angles.ts'
import { comparison } from './comparison.mjs'
import { drill, request, rolling, runner, withRunners } from './drills.ts'
import { feasibility } from './feasibility.mjs'

const [mode, size, ...indices] = process.argv.slice(2)
const count = Number(size)
assert(['original','travel','follow','run-line','run-rearm'].includes(mode))
assert(Number.isInteger(count) && count >= 3 && count <= 22)

function frozen(file, expected) {
  const bytes = readFileSync(new URL('../intelligence/finishing-004/' + file, import.meta.url))
  assert.equal(hash('sha256', bytes), expected, 'Check the pinned AI export')
  return bytes
}

frozen('policy.ts', '11fb8d0cbc149bca7b74f8a8211759d9087d3343fc2108c04adaece7b0c6f0eb')
const fits = JSON.parse(frozen('open-play.json', '633f5a0e1115f8e07b36efcbae4d897034726b09822fd4851bd9b9c13cf5485a'))
const selected = group => group.reduce((a,b) => b.validation > a.validation ? b : a)
const controls = { stock:null, drill:selected(fits.drill), match:selected(fits.match) }

// Install the research observer before any module that imports the solver.
const { run, make, strikeUsesTravel } = await comparison(mode)
const { finishAt } = await import('../intelligence/finishing-004/policy.ts')
const { regulation:pitch } = await import('../../src/eleven/formation.ts')
const { possession } = await import('../../src/eleven/coaching.ts')
const { squadBrain } = await import('../../src/eleven/decisions.ts')

// AI's coordinates.ts maps the observed player and ball into the archived
// attacking frame. Translate metres, reflect x as needed, never rescale speed.
function command(view, actor, aim) {
  const sign = Math.sign(aim.x), half = field.length/2
  const place = p => ({ ...p, x:half + sign*(p.x-aim.x), vx:sign*p.vx })
  const angle = a => atan2(sin(a), sign*cos(a))
  const p = view.self
  const self = { ...place(p), team:0, facing:angle(p.facing) }
  const local = { ...view, self, others:[], ball:place(view.ball) }
  const move = finishAt(local, actor, { x:half, y:aim.y })
  const target = { x:p.x + sign*(move.target.x-self.x), y:move.target.y }
  return { ...move, target, facing:angle(move.facing), aim }
}

// Follow the individual.ts gate. The ordinary brain still chooses the plan.
// Each active runner has private observations and a separate command clock.
function brain(team, active, fit, standby) {
  return () => {
    let view, held, last = -Infinity, touching = false, closed = false
    const choose = squadBrain(team, 1, pitch, possession, new Map(), b => { view=b })()
    const wait = standby()
    return sight => {
      if (!active.has(sight.self.id)) return wait(sight)
      const plan = choose(sight)
      assert.equal(view.tick, sight.tick)
      if (!fit) return plan
      if (view.restart || !view.ball || plan.aim?.x !== (team ? -1 : 1)*pitch.length/2) {
        held = undefined
        touching = closed = false
        return plan
      }
      if (held && !touching && view.justTouched) closed = true
      touching = view.justTouched
      if (closed) return plan
      if (!held || view.tick-last >= 2) {
        held = command(view, fit.actor, plan.aim)
        last = view.tick
      }
      return held
    }
  }
}

function* openings() {
  for (const [distance,y] of [[7.4,1.65],[10.7,-3.65]]) for (const pressure of [false,true]) {
    for (const [pace,gap,vx,vy,dy,angle] of [
      [.6,.75,-.45,.12,.04,.065], [2.65,1.16,.78,-.17,-.06,-.135], [4.2,1.57,1.95,.24,.14,.11],
    ]) yield { distance,y,pressure,pace,gap,vx,vy,dy,angle }
  }
}

function play({ distance,y,pressure,pace,gap,vx,vy,dy,angle }, sign, fit) {
  const x = pitch.length/2 - distance, team = Number(sign < 0)
  const place = (x,y,a,v,t,n) => runner(sign*x, y, sign>0 ? a : Math.PI-a, v, t, n)
  const attacker = place(x-gap,y-dy,angle,pace,team,9)
  const teammate = place(x-5.5,y-(y>0 ? 9 : -9),0,1.35,team,7)
  const marker = pressure ? place(x+1.42,y+1.07,-2.67,2.25,1-team,4) : place(x-8.4,y+9,0,.6,1-team,4)
  const players = [attacker, marker, teammate]
  const active = new Set(players.map(p => p.id))
  const base = withRunners({ players, seconds:4.8, ball:rolling(x*sign,y,vx*sign,vy),
    command:p => request(p,p.facing,0,'support') }, count)
  for (const p of base.players.slice(players.length)) {
    p.x = (p.number-6)*3
    p.y = p.team ? 23 : -23
    p.facing = p.team ? Math.PI : 0
  }
  const { options, from } = drill(base, 2)
  options.period = { players:structuredClone(from.players), pitch, homeDirection:1, score:[0,0],
    startTick:0, circle:pitch.circle, offside:true, opening:0 }
  options.motor = () => make(new Map())
  options.brains = options.brains.map((wait,team) => brain(team,active,fit,wait))
  const { hits, rows, replay } = run({ options,from })
  if (strikeUsesTravel) assert(hits.every(h => h.mismatch===0))
  const end = replay.events.findIndex(e => ['goal','out','offside','second-touch','restart'].includes(e.kind))
  // Index, not time. Retain the recorded order of shared impacts.
  const impacts = hits.filter(h => end<0 || h.eventIndex<end)
  const stop = replay.events[end]
  const goal = stop?.kind==='goal' && stop.team===team
  const direct = goal && impacts.length>0 && impacts.every(h => h.player===attacker.id)
  const strike = impacts.find(h => h.kind==='strike')
  return { primary:attacker.id, goal, direct, stop, events:hash('sha256', JSON.stringify(replay.events)),
    trajectory:hash('sha256', JSON.stringify(rows.map(r=>r.ball))), impacts,
    firstDrive: strike && feasibility(rows[strike.step],strike) }
}

const trials = [...openings()]
const selectedIndices = indices.length ? indices.map(Number) : [...trials.keys()]
for (const j of selectedIndices) {
  assert(Number.isInteger(j) && trials[j])
  for (const sign of [1,-1]) for (const [label,fit] of Object.entries(controls)) {
    console.log(JSON.stringify({ mode,count,j,sign,label,seed:2,opening:trials[j],fit:fit?.seed,
      step:fit?.selected, ...play(trials[j],sign,fit) }))
  }
}
