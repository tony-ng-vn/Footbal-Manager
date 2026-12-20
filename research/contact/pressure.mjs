// Diagnostic for the AI owner's existing failure. See clearance.md for the
// isolated export. No fit and no change to the official evaluation.
import assert from 'node:assert/strict'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { simulate } from '../../src/small-match/engine.ts'
import { makeBrain } from '../../src/small-match/player.ts'
import { makeSensor } from '../../src/small-match/perception/sight.ts'
import { support } from '../../src/small-match/team.ts'
import { motor } from '../../src/small-match/movement.ts'
import { field } from '../../src/small-match/model.ts'
import { audit } from '../small-match/evaluation/audit.ts'
import { avoid } from './avoid.mjs'

const { player,loadActor } = await import('../intelligence/finishing-004/individual.ts')
const { actor } = loadActor('research/intelligence/finishing-004/open-play.json','match')
const seed = 6043781, tick = 50*TICK_HZ
const legs = new Map()
let initial, lastLearned
const brain = player(actor,7+seed%3,t=>{ lastLearned=t })
const replay = simulate({seed,brains:[makeBrain(support),brain],motor:()=>motor(legs)},{
  before(state) {
    if (state.tick===tick) initial = structuredClone({state,legs})
  },
})
const original = audit(replay)
assert.equal(original.errors[0].code,'runner-bounds')
const runner = original.bounds.runner.player
const start = replay.frames[tick], taker = start.restart.taker
console.log('Frozen failure',original.errors,'last learned',lastLearned,'restart taker',taker)
assert(lastLearned<tick)

// Isolate the pressure after the whistle. Root movement has no ball input.
// Reapply the recorded goals, facing and requested swing at each decision.
// The sensor forgets old tracks at a new restart, as in the original.
const duration = 1.1
const hz = Math.round(1/(TICK_HZ*DT))
const distance = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function run(mode,remove,seen = 'both') {
  const { state,legs } = structuredClone(initial)
  const move = motor(legs)
  const order = state.players.map((p,i)=>({p,i})).filter(({p})=>p.id!==remove)
  const rows = order.map(({p,i})=>({p,i,look:makeSensor()}))
  const self = rows.find(r=>r.p.id===runner)
  const other = rows.find(r=>r.p.id===taker)
  let commands, min = Infinity, outside = 0, speed = 0, steps = 0
  let affected = 0, diverted = 0, peak = 0
  const changes = {}, first = {}
  for (let k=0;k<Math.round(duration/DT);k++) {
    if (k%hz===0) {
      const f = replay.frames[tick+k/hz]
      assert(f.restart)
      commands = rows.map(({p,i,look})=>{
        if (mode==='original' && !remove) {
          assert.equal(p.x,f.players[i].x)
          assert.equal(p.y,f.players[i].y)
        }
        const view = look({ tick:f.tick,self:p,others:rows.filter(o=>o.p!==p).map(o=>o.p),
          ball:{...f.ball,vx:0,vy:0},restart:f.restart })
        const peer = p.id===runner ? taker : p.id===taker ? runner : undefined
        if (view.others.some(q=>q.id===peer && q.age===0)) first[p.id]??=f.tick
        if (seen!=='both' && seen!==p.id) view.others = []
        const q = f.intents[i], command = avoid(view,q,mode)
        if (command!==q) changes[p.id] = (changes[p.id]??0)+1
        return command
      })
    }
    // Even when the collision constrains closing speed, tangential slip
    // can leave more than a micrometre of separation by the endpoint.
    // Re-evaluate this runner's free step on a private copy. No feedback.
    const isolated = { ...self.p }
    motor(new Map([[runner,{ ...legs.get(runner) }]]))([isolated],[commands[rows.indexOf(self)]])
    move(rows.map(r=>r.p),commands)
    const dv = Math.hypot(self.p.vx-isolated.vx,self.p.vy-isolated.vy)
    if (dv>1e-8) affected++
    diverted += dv
    peak = Math.max(peak,dv)
    if (other) {
      const d = distance(self.p,other.p)
      min = Math.min(min,d)
      if (d<=.640001) steps++
    }
    outside = Math.max(outside,Math.abs(self.p.y)-field.width/2)
    speed = Math.max(speed,...rows.map(r=>r.p.speed))
  }
  assert(min>=.64-1e-6 && speed<=6.000001)
  return {mode,seen,remove,min,steps,affected,diverted,peak,outside,changes,first,
    toSpot:other && distance(other.p,start.restart.spot),returnGap:distance(self.p,start.intents[self.i].target)}
}

const originalPath = run('original')
console.log(JSON.stringify(originalPath))
console.log(JSON.stringify(run('original',taker)))
for (const mode of ['brake','step','margin']) {
  for (const sight of ['both',taker,runner,'none']) {
    const result = run(mode,undefined,sight)
    if (sight==='none') assert.deepEqual({...result,mode:'original',seen:'both'},originalPath)
    console.log(JSON.stringify(result))
  }
}
